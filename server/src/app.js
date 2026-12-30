const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const { connectDb } = require('./config/db');
const { loadUser } = require('./middleware/auth');
const { notFound, onError } = require('./middleware/errors');
const { workWhileVisited } = require('./services/notifications');

const app = express();

app.set('trust proxy', 1); // Vercel and the local Angular proxy sit in front
app.disable('x-powered-by');
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Serverless functions start without a connection, so make sure of it here.
app.use(async (req, res, next) => {
  await connectDb();
  next();
});

app.use(workWhileVisited);

app.use('/s', require('./routes/share'));

app.use('/api', loadUser, (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/catalog'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/cron', require('./routes/cron'));
app.use('/api/photos', require('./routes/photos'));
app.use('/api/community', require('./routes/community'));
app.use('/api/moderation', require('./routes/moderation'));
app.use('/api/admin', require('./routes/admin'));

app.use(notFound);
app.use(onError);

module.exports = app;
