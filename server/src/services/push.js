const { env } = require('../config/env');
const { PushDevice } = require('../models/notifications');

/**
 * web-push is an ES module. Some hosts cannot require() one, so it is loaded with import(),
 * and only when a message goes out: a problem here fails one push message, never a login or a search.
 */
let library = null;
function loadLibrary() {
  library ??= import('web-push').catch((error) => {
    library = null; // the next attempt tries again
    throw error;
  });
  return library;
}

const isConfigured = () => Boolean(env.push.publicKey && env.push.privateKey);

/**
 * The browser tells us where to send its messages. Only the push services of
 * real browsers are accepted, so nobody can make this server call other addresses.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge on Android, Opera, Brave, Samsung
  /^jmt17\.google\.com$/, // test versions of Chrome
  /(^|\.)push\.services\.mozilla\.com$/, // Firefox
  /\.notify\.windows\.com$/, // Edge
  /(^|\.)push\.apple\.com$/, // Safari
];

function isPushAddress(endpoint) {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

async function sendToDevice(device, payload, { ttl, urgent }) {
  if (process.env.NODE_ENV === 'test') return module.exports.testSend(device, payload);
  const subject = env.smtp.user ? `mailto:${env.smtp.user}` : 'mailto:admin@reddbus.example';
  const webPush = await loadLibrary();
  return webPush.sendNotification({ endpoint: device.endpoint, keys: device.keys }, JSON.stringify(payload), {
    vapidDetails: { subject, ...env.push },
    TTL: ttl,
    urgency: urgent ? 'high' : 'normal',
    timeout: 10000,
  });
}

/**
 * Sends to every device of a person. Counts as sent when one device took it.
 * Devices that no longer exist are forgotten.
 */
async function sendToUser(userId, payload, options) {
  const devices = await PushDevice.find({ user: userId });
  let sent = 0;
  let error = null;
  await Promise.all(
    devices.map(async (device) => {
      try {
        await sendToDevice(device, payload, options);
        sent += 1;
      } catch (problem) {
        if ([404, 410].includes(problem.statusCode)) await device.deleteOne();
        else error = problem;
      }
    }),
  );
  return { sent, error };
}

module.exports = { isConfigured, isPushAddress, loadLibrary, sendToUser, testSend: async () => {} };
