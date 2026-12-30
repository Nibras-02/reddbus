const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env'), quiet: true });

const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

// Emails and reminders are written without a visitor, so the address of the site must be known.
const publicUrl =
  process.env.PUBLIC_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  (isProduction ? '' : 'http://localhost:4200');

const env = {
  isProduction,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || (isProduction ? '' : 'mongodb://127.0.0.1:27017/reddbus'),
  jwtSecret: process.env.JWT_SECRET || '',
  publicUrl: publicUrl.replace(/\/+$/, ''),
  /** Protects the address that starts the background work on Vercel. */
  cronSecret: process.env.CRON_SECRET || '',
  push: {
    publicKey: process.env.VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 465,
    user: process.env.SMTP_USER || '',
    // Google shows app passwords in groups of four; the spaces are not part of the password.
    pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
    from: process.env.MAIL_FROM || '',
  },
};

function assertConfig() {
  const missing = [];
  if (!env.mongoUri) missing.push('MONGODB_URI');
  if (env.jwtSecret.length < 32) missing.push('JWT_SECRET (at least 32 characters)');
  if (missing.length) {
    throw new Error(
      `Missing settings: ${missing.join(', ')}. Run "npm run setup" in the server folder, or add them in Vercel.`,
    );
  }
}

module.exports = { env, assertConfig };
