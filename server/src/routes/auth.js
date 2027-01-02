const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { LANGUAGE_CODES } = require('../i18n/notifications');
const check = require('../utils/validate');
const { fail } = require('../utils/http');
const { startSession, endSession, requireUser } = require('../middleware/auth');
const { authLimiter } = require('../middleware/limits');
const { issueCode, redeemCode } = require('../services/codes');

const router = express.Router();
const ROUNDS = 11;
// Compared when no account matches, so both cases take the same time.
const DUMMY_HASH = bcrypt.hashSync('no-account-has-this-password', ROUNDS);

router.post('/register', authLimiter, async (req, res) => {
  const body = req.body || {};
  const name = check.text(body.name, 'Name', { min: 2, max: 60, field: 'name' });
  const email = check.email(body.email);
  const password = check.password(body.password);
  if (await User.exists({ email })) {
    fail(409, 'An account with this email already exists', { field: 'email' });
  }
  // The page sends the language that the person sees, so the first email is already in it.
  const chosen = LANGUAGE_CODES.includes(body.language) && { language: body.language, languageChosen: true };
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, ROUNDS), ...chosen });
  const delivery = await issueCode(user, 'verify');
  startSession(res, user);
  res.status(201).json({ user: user.toPrivate(), delivery });
});

router.post('/login', authLimiter, async (req, res) => {
  const body = req.body || {};
  const email = check.email(body.email);
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');
  const matches = await bcrypt.compare(String(body.password || ''), user?.passwordHash || DUMMY_HASH);
  if (!user || !matches) fail(401, 'Email or password is incorrect');
  startSession(res, user);
  res.json({ user: user.toPrivate() });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  res.json({ user: req.user ? req.user.toPrivate() : null });
});

router.patch('/me', requireUser, async (req, res) => {
  const body = req.body || {};
  if ('name' in body) req.user.name = check.text(body.name, 'Name', { min: 2, max: 60, field: 'name' });
  if ('bio' in body) req.user.bio = check.text(body.bio, 'Bio', { max: 240, optional: true, field: 'bio' });
  if ('homeCity' in body) {
    req.user.homeCity = check.text(body.homeCity, 'Home city', { max: 60, optional: true, field: 'homeCity' });
  }
  if ('language' in body) {
    req.user.language = check.oneOf(body.language, LANGUAGE_CODES, 'Language', 'language');
    req.user.languageChosen = true;
  }
  if ('phone' in body) req.user.phone = body.phone ? check.phone(body.phone) : '';
  await req.user.save();
  res.json({ user: req.user.toPrivate() });
});

router.post('/resend-code', authLimiter, requireUser, async (req, res) => {
  if (req.user.emailVerified) fail(400, 'Your email is already verified');
  res.json({ delivery: await issueCode(req.user, 'verify') });
});

router.post('/verify-email', authLimiter, requireUser, async (req, res) => {
  if (req.user.emailVerified) return res.json({ user: req.user.toPrivate() });
  const user = await redeemCode(req.user._id, 'verify', req.body?.code);
  user.emailVerified = true;
  await user.save();
  return res.json({ user: user.toPrivate() });
});

router.post('/forgot-password', authLimiter, async (req, res) => {
  const email = check.email(req.body?.email);
  const user = await User.findOne({ email });
  // The answer is the same for unknown emails, so nobody can test who has an account.
  if (user) await issueCode(user, 'reset').catch((error) => console.warn(error.message));
  res.json({ ok: true });
});

router.post('/reset-password', authLimiter, async (req, res) => {
  const email = check.email(req.body?.email);
  const password = check.password(req.body?.password);
  const account = await User.findOne({ email });
  if (!account) fail(400, 'That code is wrong or has expired', { field: 'code' });
  const user = await redeemCode(account._id, 'reset', req.body?.code);
  user.passwordHash = await bcrypt.hash(password, ROUNDS);
  user.tokenVersion += 1;
  user.emailVerified = true; // the code proved that this inbox is theirs
  await user.save();
  startSession(res, user);
  res.json({ user: user.toPrivate() });
});

router.post('/change-password', authLimiter, requireUser, async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');
  if (!(await bcrypt.compare(String(req.body?.current || ''), user.passwordHash))) {
    fail(400, 'Your current password is incorrect', { field: 'current' });
  }
  user.passwordHash = await bcrypt.hash(check.password(req.body?.password), ROUNDS);
  user.tokenVersion += 1;
  await user.save();
  startSession(res, user);
  res.json({ ok: true });
});

module.exports = router;
