const nodemailer = require('nodemailer');
const { env } = require('../config/env');

const isConfigured = () => Boolean(env.smtp.user && env.smtp.pass);

let transport = null;
function getTransport() {
  transport ??= nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return transport;
}

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

// Reserved endings that can never receive mail. The sample members use them.
const SAMPLE_ADDRESS = /(\.(example|test|invalid|localhost)|@example\.(com|org|net))$/i;

/**
 * Sends one email. Returns 'sent', 'console' (local computer without email
 * settings) or 'sample' (the address is only a sample). Throws when it fails.
 */
async function sendMail({ to, subject, text, html, headers, messageId }) {
  if (process.env.NODE_ENV === 'test') {
    if (module.exports.testFailure) throw module.exports.testFailure;
    module.exports.outbox.push({ to, subject, text, html, headers });
    return 'sent';
  }
  if (!isConfigured()) {
    if (env.isProduction) throw new Error('SMTP_USER and SMTP_PASS are not set');
    console.log(`\n--- Email to ${to} ---\n${subject}\n\n${text}\n--- end ---\n`);
    return 'console';
  }
  if (SAMPLE_ADDRESS.test(to)) return 'sample';
  await getTransport().sendMail({
    from: env.smtp.from || `ReddBus <${env.smtp.user}>`,
    to,
    subject,
    text,
    html,
    headers,
    messageId,
  });
  return 'sent';
}

/**
 * Sends a 6-digit code. Returns how it was delivered:
 * 'email', 'console' (local computer without email settings) or 'failed'.
 */
async function sendCode({ to, name, code, purpose }) {
  const reset = purpose === 'reset';
  const lead = reset
    ? 'Use this code to choose a new password:'
    : 'Use this code to verify your email and join the community:';

  if (process.env.NODE_ENV === 'test') {
    module.exports.outbox.push({ to, code, purpose });
    return 'email';
  }
  const showInTerminal = () => {
    console.log(`\n  ReddBus ${purpose} code for ${to}: ${code}\n`);
    return 'console';
  };
  if (!isConfigured() && !env.isProduction) return showInTerminal();
  try {
    const result = await sendMail({
      to,
      subject: reset ? 'Reset your ReddBus password' : 'Verify your ReddBus account',
      text: `Hello ${name},\n\n${lead}\n\n${code}\n\nThe code works for 15 minutes. If you did not ask for it, ignore this email.\n\nReddBus`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#231f20">
        <h1 style="color:#c4162f;font-size:24px">ReddBus</h1>
        <p>Hello ${escapeHtml(name)},</p><p>${lead}</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p>
        <p>The code works for 15 minutes. If you did not ask for it, ignore this email.</p></div>`,
    });
    if (result === 'sample') return env.isProduction ? 'failed' : showInTerminal();
    return 'email';
  } catch (error) {
    console.error('Email could not be sent:', error.message);
    return 'failed';
  }
}

module.exports = { sendMail, sendCode, escapeHtml, isConfigured, outbox: [], testFailure: null };
