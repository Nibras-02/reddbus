const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const { fail } = require('../utils/http');

const COOKIE = 'reddbus_session';
const WEEK_SECONDS = 7 * 24 * 60 * 60;

const cookieOptions = {
  httpOnly: true, // page scripts cannot read it
  sameSite: 'lax', // other websites cannot send it with a POST
  secure: env.isProduction,
  path: '/',
};

function startSession(res, user) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion || 0 }, env.jwtSecret, {
    expiresIn: WEEK_SECONDS,
  });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: WEEK_SECONDS * 1000 });
}

const endSession = (res) => res.clearCookie(COOKIE, cookieOptions);

/** Fills req.user when a valid session cookie is present. Never rejects. */
async function loadUser(req, res, next) {
  const token = req.cookies[COOKIE];
  if (token) {
    let claims = null;
    try {
      claims = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      endSession(res);
    }
    if (claims) {
      const user = await User.findById(claims.sub).select('+tokenVersion');
      if (user && user.tokenVersion === claims.v) req.user = user;
      else endSession(res);
    }
  }
  next();
}

function requireUser(req, res, next) {
  if (!req.user) fail(401, 'Please log in to continue', { code: 'LOGIN_REQUIRED' });
  next();
}

/** Community writing is only for people who confirmed their email. */
function requireVerified(req, res, next) {
  if (!req.user) fail(401, 'Please log in to continue', { code: 'LOGIN_REQUIRED' });
  if (!req.user.emailVerified) {
    fail(403, 'Only verified users can post. Please verify your email first.', {
      code: 'VERIFY_REQUIRED',
    });
  }
  if (req.user.isSuspended()) {
    fail(403, 'A moderator has paused your posting for now', { code: 'SUSPENDED' });
  }
  next();
}

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) fail(401, 'Please log in to continue', { code: 'LOGIN_REQUIRED' });
  if (!roles.includes(req.user.role)) fail(403, 'You do not have access to this page');
  next();
};

const requireModerator = requireRole('moderator', 'admin');
const requireAdmin = requireRole('admin');

const isModerator = (user) => Boolean(user && ['moderator', 'admin'].includes(user.role));

module.exports = {
  startSession,
  endSession,
  loadUser,
  requireUser,
  requireVerified,
  requireModerator,
  requireAdmin,
  isModerator,
};
