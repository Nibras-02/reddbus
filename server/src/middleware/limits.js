const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const makeLimiter = (minutes, limit) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    keyGenerator: (req) => (req.user ? `user:${req.user._id}` : ipKeyGenerator(req.ip)),
    handler: (req, res) => {
      const message = 'Too many attempts. Please wait a few minutes and try again.';
      res.status(429).json({ message, template: message, params: {} });
    },
  });

module.exports = {
  authLimiter: makeLimiter(15, 30),
  writeLimiter: makeLimiter(10, 60),
  shareLimiter: makeLimiter(10, 60),
};
