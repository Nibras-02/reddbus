const express = require('express');
const { env } = require('../config/env');
const User = require('../models/User');
const { CHANNELS, TOPICS, TYPES, Delivery, Notification, PushDevice } = require('../models/notifications');
const { LANGUAGES, LANGUAGE_CODES } = require('../i18n/notifications');
const { requireUser } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/limits');
const { readStopOffersToken } = require('../services/messages');
const notifications = require('../services/notifications');
const { retry, sendDue } = require('../services/delivery');
const push = require('../services/push');
const check = require('../utils/validate');
const { fail, paging } = require('../utils/http');

const router = express.Router();

/* These work without a login: they carry their own secret. */

/** The device says that it showed the message, or that the person opened it. */
router.post('/receipt', async (req, res) => {
  const receipt = String(req.body?.receipt || '');
  const status = req.body?.opened === true ? 'opened' : 'delivered';
  const before = status === 'opened' ? ['sending', 'sent', 'delivered'] : ['sending', 'sent'];
  if (receipt) {
    const delivery = await Delivery.findOneAndUpdate(
      { receipt, channel: 'push', status: { $in: before } },
      { $set: { status, code: '' }, $push: { log: { at: new Date(), status, detail: '' } } },
    );
    if (delivery && status === 'opened') {
      await Notification.updateOne({ _id: delivery.notification, readAt: null }, { $set: { readAt: new Date() } });
    }
  }
  res.json({ ok: true });
});

/** The link at the end of an offer email, and the button of the mail program. */
router.post('/stop-offers', async (req, res) => {
  const userId = readStopOffersToken(req.query.token);
  if (!userId) fail(400, 'This link is not valid. Please change it in your notification settings.');
  await User.updateOne({ _id: userId }, { $set: { 'notify.offers': false } });
  res.json({ ok: true });
});

router.use(requireUser);

/* History */

router.get('/', async (req, res) => {
  const { page, limit, skip } = paging(req.query, 15);
  const filter = { user: req.user._id };
  if (req.query.unread === '1') filter.readAt = null;
  if (TOPICS.includes(req.query.topic)) {
    filter.type = { $in: Object.keys(TYPES).filter((type) => TYPES[type] === req.query.topic) };
  }
  const [list, total, unread] = await Promise.all([
    Notification.find(filter).sort('-createdAt -_id').skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, readAt: null }),
  ]);
  res.json({
    page,
    total,
    unread,
    hasMore: skip + list.length < total,
    items: await notifications.describeNotifications(list, req.user.language),
  });
});

router.get('/unread', async (req, res) => {
  res.json({ unread: await Notification.countDocuments({ user: req.user._id, readAt: null }) });
});

router.post('/read', async (req, res) => {
  const filter = { user: req.user._id, readAt: null };
  if (req.body?.id) filter._id = check.id(req.body.id, 'Notification');
  await Notification.updateMany(filter, { $set: { readAt: new Date() } });
  res.json({ unread: await Notification.countDocuments({ user: req.user._id, readAt: null }) });
});

router.post('/deliveries/:id/retry', writeLimiter, async (req, res) => {
  const id = check.id(req.params.id, 'Message');
  const delivery = await retry({ _id: id, user: req.user._id });
  if (!delivery) fail(409, 'This message does not need another attempt');
  await sendDue({ filter: { _id: delivery._id } });
  res.json(notifications.describeDelivery(await Delivery.findById(id)));
});

/* Settings */

const describeSettings = async (user) => ({
  language: user.language,
  languages: LANGUAGES,
  email: user.notify.email,
  push: user.notify.push,
  offers: user.notify.offers,
  reminderHours: user.notify.reminderHours,
  reminderChoices: notifications.REMINDER_HOURS,
  topics: Object.fromEntries(
    TOPICS.map((topic) => [topic, Object.fromEntries(CHANNELS.map((c) => [c, user.notify.topics[topic][c]]))]),
  ),
  emailAddress: user.email,
  pushKey: push.isConfigured() ? env.push.publicKey : '',
  devices: (await PushDevice.find({ user: user._id }).sort('-updatedAt')).map((d) => ({
    id: String(d._id),
    name: d.name,
    endpoint: d.endpoint,
    since: d.createdAt,
  })),
});

router.get('/settings', async (req, res) => {
  res.json(await describeSettings(req.user));
});

/** Only the values that are sent are changed. */
router.patch('/settings', writeLimiter, async (req, res) => {
  const body = req.body || {};
  const { user } = req;
  for (const key of ['email', 'push', 'offers']) {
    if (typeof body[key] === 'boolean') user.notify[key] = body[key];
  }
  for (const topic of TOPICS) {
    for (const channel of CHANNELS) {
      const value = body.topics?.[topic]?.[channel];
      if (typeof value === 'boolean') user.notify.topics[topic][channel] = value;
    }
  }
  if (Array.isArray(body.reminderHours)) {
    user.notify.reminderHours = notifications.REMINDER_HOURS.filter((h) => body.reminderHours.includes(h));
  }
  if ('language' in body) user.language = check.oneOf(body.language, LANGUAGE_CODES, 'Language', 'language');
  await user.save();
  res.json(await describeSettings(user));
});

/* Devices for push messages */

const MAX_DEVICES = 10;

router.post('/devices', writeLimiter, async (req, res) => {
  const { endpoint, keys } = req.body?.subscription || {};
  const isKey = (value) => typeof value === 'string' && /^[\w-]{16,120}=*$/.test(value);
  if (!push.isPushAddress(endpoint) || endpoint.length > 1000 || !isKey(keys?.p256dh) || !isKey(keys?.auth)) {
    fail(400, 'This browser cannot receive push messages');
  }
  // The same browser may have belonged to another member before.
  await PushDevice.findOneAndUpdate(
    { endpoint },
    {
      $set: {
        user: req.user._id,
        keys: { p256dh: keys.p256dh, auth: keys.auth },
        name: check.text(req.body.name, 'Name', { max: 60, optional: true }),
      },
    },
    { upsert: true },
  );
  const extra = await PushDevice.find({ user: req.user._id }).sort('-updatedAt').skip(MAX_DEVICES).select('_id');
  await PushDevice.deleteMany({ _id: { $in: extra } });
  res.status(201).json(await describeSettings(req.user));
});

router.post('/devices/remove', writeLimiter, async (req, res) => {
  const filter = { user: req.user._id };
  if (req.body?.id) filter._id = check.id(req.body.id, 'Device');
  else filter.endpoint = String(req.body?.endpoint || '');
  await PushDevice.deleteOne(filter);
  res.json(await describeSettings(req.user));
});

router.post('/test', writeLimiter, async (req, res) => {
  const notification = await notifications.notify(req.user, { type: 'test', link: '/notifications' });
  res.status(201).json({ id: String(notification._id) });
});

module.exports = router;
