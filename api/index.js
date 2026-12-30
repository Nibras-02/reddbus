// Vercel runs this file as one serverless function for /api/* and /s/*.
const { assertConfig } = require('../server/src/config/env');

assertConfig();

module.exports = require('../server/src/app');
