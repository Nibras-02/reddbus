const express = require('express');
const { Booking } = require('../models/transport');
const { requireUser } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/limits');
const bookings = require('../services/bookings');
const check = require('../utils/validate');
const { fail } = require('../utils/http');

const router = express.Router();
router.use(requireUser);

/** Finds a booking of the signed-in person. Other people's bookings look missing. */
async function ownBooking(req) {
  const booking = await Booking.findOne({
    _id: check.id(req.params.id, 'Booking'),
    user: req.user._id,
  });
  if (!booking) fail(404, '{label} not found', { params: { label: 'Booking' } });
  return booking;
}

router.get('/', async (req, res) => {
  const list = await Booking.find({ user: req.user._id, status: { $ne: 'expired' } })
    .sort('-createdAt')
    .limit(100);
  const described = await Promise.all(list.map(bookings.describeBooking));
  res.json(described.filter((b) => b.state !== 'expired'));
});

router.post('/', writeLimiter, async (req, res) => {
  const booking = await bookings.createBooking(req.user, req.body || {});
  res.status(201).json(await bookings.describeBooking(booking));
});

router.get('/:id', async (req, res) => {
  res.json(await bookings.describeBooking(await ownBooking(req)));
});

router.post('/:id/pay', writeLimiter, async (req, res) => {
  const paid = await bookings.payBooking(await ownBooking(req), req.body?.method);
  res.json(await bookings.describeBooking(paid));
});

router.post('/:id/cancel', writeLimiter, async (req, res) => {
  const reason = check.text(req.body?.reason, 'Reason', { max: 200, optional: true });
  const cancelled = await bookings.cancelBooking(await ownBooking(req), reason);
  res.json(await bookings.describeBooking(cancelled));
});

module.exports = router;
