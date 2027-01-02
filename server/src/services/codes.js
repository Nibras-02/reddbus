const crypto = require('crypto');
const { env } = require('../config/env');
const User = require('../models/User');
const { sendCode } = require('./mailer');
const { fail } = require('../utils/http');
const { MINUTE } = require('../utils/time');

const VALID_FOR = 15 * MINUTE;
const RESEND_AFTER = MINUTE;
const MAX_ATTEMPTS = 5;

const FIELD = { verify: 'verifyCode', reset: 'resetCode' };

const hashCode = (userId, code) =>
  crypto.createHmac('sha256', env.jwtSecret).update(`${userId}:${code}`).digest('hex');

/** Creates a new code, stores only its hash, and sends it. */
async function issueCode(user, purpose) {
  const field = FIELD[purpose];
  const now = new Date();
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  // The filter allows one code a minute, even when two requests arrive together.
  const updated = await User.updateOne(
    {
      _id: user._id,
      $or: [
        { [`${field}.sentAt`]: { $exists: false } },
        { [`${field}.sentAt`]: { $lte: new Date(now - RESEND_AFTER) } },
      ],
    },
    {
      $set: {
        [field]: {
          hash: hashCode(user._id, code),
          expiresAt: new Date(now.getTime() + VALID_FOR),
          sentAt: now,
          attempts: 0,
        },
      },
    },
  );
  if (!updated.modifiedCount) fail(429, 'Please wait a minute before asking for a new code');
  const delivery = await sendCode({ to: user.email, name: user.name, code, purpose, language: user.language });
  if (delivery === 'failed') {
    // Let the person try again at once, because nothing reached them.
    await User.updateOne({ _id: user._id }, { $unset: { [field]: 1 } });
  }
  return delivery;
}

/** Checks a code and burns it. Fails with a clear message when it is wrong. */
async function redeemCode(userId, purpose, code) {
  const field = FIELD[purpose];
  const wrong = () => fail(400, 'That code is wrong or has expired', { field: 'code' });
  // Count the attempt before comparing, so parallel guesses cannot dodge the limit.
  const user = await User.findOneAndUpdate(
    {
      _id: userId,
      [`${field}.expiresAt`]: { $gt: new Date() },
      [`${field}.attempts`]: { $lt: MAX_ATTEMPTS },
    },
    { $inc: { [`${field}.attempts`]: 1 } },
    { returnDocument: 'after' },
  ).select(`+${field} +tokenVersion`);
  if (!user) wrong();
  const given = Buffer.from(hashCode(userId, String(code || '').trim()));
  const stored = Buffer.from(user[field].hash);
  if (given.length !== stored.length || !crypto.timingSafeEqual(given, stored)) wrong();
  user[field] = undefined;
  return user; // the caller saves it together with its own change
}

module.exports = { issueCode, redeemCode };
