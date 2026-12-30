const { Delivery, Notification } = require('../models/notifications');
const User = require('../models/User');
const { sendMail } = require('./mailer');
const push = require('./push');
const { buildEmail, describe, topicOf } = require('./messages');
const { DAY, MINUTE } = require('../utils/time');

/** How long to wait after each failed attempt. After the last one the message has failed. */
const RETRY_AFTER = [1 * MINUTE, 5 * MINUTE, 30 * MINUTE, 120 * MINUTE];
const MAX_ATTEMPTS = RETRY_AFTER.length + 1;
const LOCK = 2 * MINUTE;
const PARALLEL = 5;

/** Does this person want this topic on this channel? */
function wants(user, topic, channel) {
  if (topic === 'test') return true;
  if (!user.notify[channel]) return false;
  if (topic === 'offer' && !user.notify.offers) return false;
  return user.notify.topics[topic][channel];
}

/** The mail server refused this address for good. Limits and login problems can be solved. */
const isRefused = (error) =>
  error.responseCode >= 550 && error.responseCode < 560 && error.command !== 'AUTH' && !/5\.4\.5|limit|quota/i.test(error.message);

const skip = (code) => ({ status: 'skipped', code });
const sent = (detail = '') => ({ status: 'sent', code: detail });
const broken = (code, error) => ({ status: 'failed', code, detail: error?.message });
const later = (code, error) => ({ status: 'retrying', code, detail: error?.message });

async function sendEmail(delivery, notification, user) {
  try {
    const result = await sendMail({
      to: delivery.to,
      // The same ID on a second attempt helps mail programs to hide a copy.
      messageId: `<${delivery._id}@reddbus>`,
      ...buildEmail(notification, user),
    });
    return result === 'sample' ? skip('sample-address') : sent(result === 'console' ? 'terminal' : '');
  } catch (error) {
    return isRefused(error) ? broken('address-refused', error) : later('mail-server', error);
  }
}

async function sendPush(delivery, notification, user, now) {
  if (!push.isConfigured() && process.env.NODE_ENV !== 'test') return skip('not-set-up');
  const { title, body } = describe(notification, user.language);
  const leaves = notification.type === 'trip_reminder' ? new Date(notification.params.when) - now : DAY;
  const payload = {
    title,
    body,
    lang: user.language,
    url: notification.link,
    tag: String(notification._id),
    receipt: delivery.receipt,
  };
  const { sent: count, error } = await push.sendToUser(user._id, payload, {
    ttl: Math.max(60, Math.round(Math.min(leaves, DAY) / 1000)),
    urgent: notification.type !== 'offer',
  });
  if (count) return sent();
  return error ? later('push-service', error) : skip('no-device');
}

async function sendNow(delivery, now) {
  const [notification, user] = await Promise.all([
    Notification.findById(delivery.notification),
    User.findById(delivery.user),
  ]);
  if (!notification || !user) return skip('removed');
  // Settings may have changed since the message was put in the queue.
  if (!wants(user, topicOf(notification.type), delivery.channel)) return skip('switched-off');
  if (notification.type === 'trip_reminder' && new Date(notification.params.when) <= now) return skip('too-late');
  return delivery.channel === 'email'
    ? sendEmail(delivery, notification, user)
    : sendPush(delivery, notification, user, now);
}

/** Takes the next waiting message. Two servers can never take the same one. */
const claim = (filter, now) =>
  Delivery.findOneAndUpdate(
    {
      ...filter,
      $or: [
        { status: { $in: ['queued', 'retrying'] }, nextAttemptAt: { $lte: now } },
        { status: 'sending', lockedUntil: { $lte: now } }, // the server stopped half way
      ],
    },
    { $set: { status: 'sending', lockedUntil: new Date(now.getTime() + LOCK) }, $inc: { attempts: 1 } },
    { sort: 'nextAttemptAt', returnDocument: 'after' },
  );

async function attempt(delivery, now) {
  let result = await sendNow(delivery, now).catch((error) => later('server', error));
  if (result.status === 'retrying' && delivery.attempts >= MAX_ATTEMPTS) result = { ...result, status: 'failed' };
  const { status, code, detail } = result;
  await Delivery.updateOne(
    // A quick device may have reported back already. That is newer than "sent".
    { _id: delivery._id, status: 'sending' },
    {
      $set: {
        status,
        code,
        nextAttemptAt: status === 'retrying' ? new Date(now.getTime() + RETRY_AFTER[delivery.attempts - 1]) : null,
      },
      $unset: { lockedUntil: 1 },
      $push: { log: { at: now, status, detail: (detail || code).slice(0, 300) } },
    },
  );
  return status;
}

/** Sends what is due, a few at a time, until nothing is left or the time is over. */
async function sendDue({ filter = {}, now = () => new Date(), stopAt = Infinity } = {}) {
  let count = 0;
  const worker = async () => {
    while (Date.now() < stopAt) {
      const delivery = await claim(filter, now());
      if (!delivery) return;
      await attempt(delivery, now());
      count += 1;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return count;
}

/** "Try again" starts over with the full number of attempts. */
const retry = (filter) =>
  Delivery.findOneAndUpdate(
    { ...filter, status: { $in: ['failed', 'retrying'] } },
    { $set: { status: 'queued', attempts: 0, code: '', nextAttemptAt: new Date() } },
    { returnDocument: 'after' },
  );

module.exports = { MAX_ATTEMPTS, RETRY_AFTER, wants, sendDue, retry };
