const mongoose = require('mongoose');
const { env } = require('./env');

mongoose.set('strictQuery', true);

let connecting = null;

/**
 * Connects once and reuses the connection. On Vercel the module stays in
 * memory between requests, so warm requests skip the connection step.
 */
async function connectDb(uri = env.mongoUri) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!connecting) {
    connecting = mongoose
      .connect(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 })
      .then(() => mongoose.connection)
      .finally(() => {
        connecting = null;
      });
  }
  return connecting;
}

module.exports = { connectDb };
