const crypto = require('crypto');
const express = require('express');
const { env } = require('../config/env');
const { runDueWork } = require('../services/notifications');
const { fail } = require('../utils/http');

const router = express.Router();

/**
 * Sends reminders and tries failed messages again. Called once a day by Vercel
 * and more often by the GitHub workflow. Both send CRON_SECRET.
 */
router.get('/notifications', async (req, res) => {
  const given = Buffer.from(req.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${env.cronSecret}`);
  if (!env.cronSecret || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    fail(401, 'You do not have access to this page');
  }
  res.json(await runDueWork());
});

module.exports = router;
