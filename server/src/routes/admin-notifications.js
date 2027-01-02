const express = require('express');
const User = require('../models/User');
const { CHANNELS, Campaign, Delivery, DELIVERY_STATES } = require('../models/notifications');
const { City } = require('../models/transport');
const { LANGUAGES } = require('../i18n/notifications');
const { isConfigured } = require('../services/mailer');
const notifications = require('../services/notifications');
const { retry, sendDue } = require('../services/delivery');
const { describe } = require('../services/messages');
const push = require('../services/push');
const { inBackground } = require('../utils/background');
const check = require('../utils/validate');
const { fail, paging } = require('../utils/http');

// Mounted in admin.js, behind the admin check.
const router = express.Router();

const countByStatus = async (match) => {
  const rows = await Delivery.aggregate([
    { $match: match },
    { $group: { _id: { group: '$campaign', channel: '$channel', status: '$status' }, n: { $sum: 1 } } },
  ]);
  return rows.map(({ _id, n }) => ({ ..._id, n }));
};

router.get('/', async (req, res) => {
  const [rows, audience, campaigns] = await Promise.all([
    countByStatus({}),
    User.countDocuments(notifications.offerAudience),
    Campaign.find().sort('-createdAt').limit(10),
  ]);
  const totals = CHANNELS.map((channel) => ({
    channel,
    ...Object.fromEntries(
      DELIVERY_STATES.map((status) => [
        status,
        rows.filter((r) => r.channel === channel && r.status === status).reduce((sum, r) => sum + r.n, 0),
      ]),
    ),
  }));
  const countOf = (campaign, states) =>
    rows
      .filter((r) => r.group && String(r.group) === String(campaign._id) && states.includes(r.status))
      .reduce((sum, r) => sum + r.n, 0);
  res.json({
    ready: { email: isConfigured(), push: push.isConfigured() },
    totals,
    audience,
    languages: LANGUAGES,
    campaigns: campaigns.map((c) => ({
      id: String(c._id),
      title: c.texts.en.title,
      languages: Object.keys(c.texts),
      status: c.status,
      recipients: c.recipients,
      sent: countOf(c, ['sent', 'delivered', 'opened']),
      waiting: countOf(c, ['queued', 'sending', 'retrying']),
      failed: countOf(c, ['failed']),
      createdAt: c.createdAt,
    })),
  });
});

router.get('/deliveries', async (req, res) => {
  const { page, limit, skip } = paging(req.query, 20);
  const filter = {};
  if (DELIVERY_STATES.includes(req.query.status)) filter.status = req.query.status;
  if (CHANNELS.includes(req.query.channel)) filter.channel = req.query.channel;
  const [items, total] = await Promise.all([
    Delivery.find(filter)
      .sort('-createdAt -_id')
      .skip(skip)
      .limit(limit)
      .populate('user', 'name')
      .populate('notification'),
    Delivery.countDocuments(filter),
  ]);
  res.json({
    page,
    total,
    hasMore: skip + items.length < total,
    items: items.map((d) => ({
      ...notifications.describeDelivery(d),
      member: d.user?.name || '',
      title: d.notification ? describe(d.notification, req.user.language).title : '',
      log: d.log,
      createdAt: d.createdAt,
    })),
  });
});

router.post('/deliveries/:id/retry', async (req, res) => {
  const id = check.id(req.params.id, 'Message');
  const delivery = await retry({ _id: id });
  if (!delivery) fail(409, 'This message does not need another attempt');
  await sendDue({ filter: { _id: delivery._id } });
  const latest = await Delivery.findById(id);
  res.json({ ...notifications.describeDelivery(latest), log: latest.log });
});

/** Does at once what otherwise happens every half minute. */
router.post('/run', async (req, res) => {
  res.json(await notifications.runDueWork());
});

router.post('/campaigns', async (req, res) => {
  const body = req.body || {};
  const texts = {};
  for (const { code } of LANGUAGES) {
    const own = body.texts?.[code] || {};
    if (code !== 'en' && !own.title && !own.body) continue; // the English text is used
    texts[code] = {
      title: check.text(own.title, 'Title', { min: 5, max: 80, field: `title-${code}` }),
      body: check.text(own.body, 'Message', { min: 10, max: 300, field: `body-${code}` }),
    };
  }
  let link = '/';
  if (body.from || body.to) {
    const from = check.text(body.from, 'From', { field: 'from' });
    const to = check.text(body.to, 'To', { field: 'to' });
    if (from === to) fail(400, 'From and To must be different cities', { field: 'to' });
    if ((await City.countDocuments({ name: { $in: [from, to] } })) !== 2) {
      fail(400, 'Choose cities from the list', { field: 'from' });
    }
    link = `/search?${new URLSearchParams({ from, to })}`;
  }
  const campaign = await Campaign.create({ texts, link, createdBy: req.user._id });
  inBackground(async () => {
    const stopAt = Date.now() + 20000;
    await notifications.continueCampaigns(stopAt);
    await sendDue({ filter: { campaign: campaign._id }, stopAt });
  });
  res.status(201).json({ id: String(campaign._id) });
});

module.exports = router;
