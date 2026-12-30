const crypto = require('crypto');
const { Booking, SeatReservation, Trip } = require('../models/transport');
const check = require('../utils/validate');
const { fail } = require('../utils/http');
const { HOUR, MINUTE } = require('../utils/time');
const { seatLayout, seatPrice } = require('./seats');
const { notifyBooking } = require('./notifications');
const { describeTrip, tripStops } = require('./trips');

const HOLD_MINUTES = 10;
const MAX_SEATS = 6;
const TAX_RATE = 0.05;
const CANCELLED_BY_OPERATOR = 'Cancelled by the operator';
const PAYMENT_METHODS = ['upi', 'card', 'netbanking'];

/** Share of the ticket price that comes back, by hours left before departure. */
const REFUND_RULES = [
  { hours: 24, percent: 90 },
  { hours: 12, percent: 50 },
  { hours: 4, percent: 25 },
  { hours: 0, percent: 0 },
];

function refundFor(booking, departureAt, now = new Date()) {
  const hoursLeft = (departureAt - now) / HOUR;
  const rule = REFUND_RULES.find((r) => hoursLeft >= r.hours);
  if (!rule) return null; // the bus has left
  return { percent: rule.percent, amount: Math.round((booking.total * rule.percent) / 100) };
}

const newReference = () => {
  // No 0/O or 1/I, because people read this aloud at the bus.
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `RD${Array.from({ length: 7 }, () => letters[crypto.randomInt(letters.length)]).join('')}`;
};

const releaseSeats = (bookingId) => SeatReservation.deleteMany({ booking: bookingId });

function readPassengers(input, trip) {
  if (!Array.isArray(input) || !input.length) fail(400, 'Choose at least one seat');
  if (input.length > MAX_SEATS) {
    fail(400, 'You can book up to {max} seats at a time', { params: { max: MAX_SEATS } });
  }
  const layout = new Map(seatLayout(trip.bus.kind).map((seat) => [seat.id, seat]));
  const used = new Set();
  return input.map((raw, i) => {
    const seat = layout.get(String(raw?.seat));
    if (!seat || used.has(seat.id)) fail(400, 'Choose valid seats');
    used.add(seat.id);
    return {
      seat: seat.id,
      name: check.text(raw.name, 'Passenger name', { min: 2, max: 60, field: `name${i}` }),
      age: check.integer(raw.age, 'Age', { min: 1, max: 110, field: `age${i}` }),
      gender: check.oneOf(raw.gender, ['male', 'female', 'other'], 'Gender', `gender${i}`),
      price: seatPrice(trip.bus.kind, seat, trip.fare),
    };
  });
}

/** Holds the seats for ten minutes while the person pays. */
async function createBooking(user, body) {
  const trip = await Trip.findById(check.id(body.tripId, 'Trip')).populate('route bus');
  if (!trip) fail(404, '{label} not found', { params: { label: 'Trip' } });
  if (trip.status === 'cancelled') fail(409, 'This bus has been cancelled');
  if (trip.departureAt <= new Date()) fail(409, 'This bus has already left');

  const passengers = readPassengers(body.passengers, trip);
  const stops = await tripStops(trip);
  const boarding = check.oneOf(body.boarding, stops.boarding.map((s) => s.name), 'Boarding point', 'boarding');
  const dropping = check.oneOf(body.dropping, stops.dropping.map((s) => s.name), 'Dropping point', 'dropping');
  const contact = { email: check.email(body.email), phone: check.phone(body.phone) };

  // Going back and choosing again should not be blocked by the person's own old hold.
  const previous = await Booking.find({ user: user._id, trip: trip._id, status: 'pending' });
  for (const old of previous) await expireBooking(old);

  const fare = passengers.reduce((sum, p) => sum + p.price, 0);
  const tax = Math.round(fare * TAX_RATE);
  const holdUntil = new Date(Date.now() + HOLD_MINUTES * MINUTE);
  const booking = new Booking({
    reference: newReference(),
    user: user._id,
    trip: trip._id,
    passengers,
    boarding,
    dropping,
    contact,
    fare,
    tax,
    total: fare + tax,
    holdUntil,
  });

  // MongoDB removes old holds about once a minute, so clear them here as well.
  const seatIds = passengers.map((p) => p.seat);
  await SeatReservation.deleteMany({
    trip: trip._id,
    seat: { $in: seatIds },
    expiresAt: { $ne: null, $lte: new Date() },
  });
  try {
    await SeatReservation.insertMany(
      passengers.map((p) => ({
        trip: trip._id,
        seat: p.seat,
        gender: p.gender,
        booking: booking._id,
        expiresAt: holdUntil,
      })),
    );
  } catch (error) {
    await releaseSeats(booking._id);
    if (error.code === 11000) {
      fail(409, 'Someone just took one of these seats. Please choose again.', { code: 'SEAT_TAKEN' });
    }
    throw error;
  }
  try {
    await booking.save();
  } catch (error) {
    await releaseSeats(booking._id);
    throw error;
  }
  return booking;
}

async function expireBooking(booking) {
  const changed = await Booking.updateOne(
    { _id: booking._id, status: 'pending' },
    { $set: { status: 'expired' } },
  );
  if (changed.modifiedCount) await releaseSeats(booking._id);
}

/** Demo payment. No card details are asked for or stored. */
async function payBooking(booking, method) {
  check.oneOf(method, PAYMENT_METHODS, 'Payment method', 'method');
  if (booking.status === 'confirmed') return booking; // a second click changes nothing
  const expired = () => fail(409, 'The time to pay is over. Please choose your seats again.', { code: 'HOLD_EXPIRED' });
  if (booking.status !== 'pending') expired();

  const trip = await Trip.findById(booking.trip);
  if (trip.status === 'cancelled' || trip.departureAt <= new Date()) {
    await expireBooking(booking);
    fail(409, 'This bus is no longer available');
  }
  // Turn the holds into permanent seats. Every seat must still be held.
  const kept = await SeatReservation.updateMany(
    { booking: booking._id, expiresAt: { $gt: new Date() } },
    { $set: { expiresAt: null } },
  );
  if (kept.modifiedCount !== booking.passengers.length) {
    // Another click of the same button may have finished first.
    const latest = await Booking.findById(booking._id);
    if (latest.status === 'confirmed') return latest;
    const held = await SeatReservation.countDocuments({ booking: booking._id, expiresAt: null });
    if (held !== booking.passengers.length) {
      await expireBooking(booking);
      expired();
    }
  }
  const confirmed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending' },
    {
      $set: {
        status: 'confirmed',
        payment: { method, reference: `DEMO${crypto.randomBytes(5).toString('hex').toUpperCase()}`, paidAt: new Date() },
      },
    },
    { returnDocument: 'after' },
  );
  if (!confirmed) return Booking.findById(booking._id);
  await notifyBooking('booking_confirmed', confirmed, { extra: { total: confirmed.total } });
  return confirmed;
}

async function cancelBooking(booking, reason) {
  const trip = await Trip.findById(booking.trip);
  if (booking.status !== 'confirmed') fail(409, 'Only confirmed bookings can be cancelled');
  const refund = refundFor(booking, trip.departureAt);
  if (!refund) fail(409, 'This bus has already left');
  const cancelled = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'confirmed' },
    {
      $set: { status: 'cancelled', cancelledAt: new Date(), cancelReason: reason, refund: refund.amount },
    },
    { returnDocument: 'after' },
  );
  if (!cancelled) fail(409, 'Only confirmed bookings can be cancelled');
  await releaseSeats(booking._id);
  await notifyBooking('booking_cancelled', cancelled, { extra: { refund: cancelled.refund } });
  return cancelled;
}

/** Used when an admin cancels a whole trip. Everybody gets a full refund. */
async function cancelTripBookings(tripId, reason) {
  const bookings = await Booking.find({ trip: tripId, status: { $in: ['pending', 'confirmed'] } });
  for (const booking of bookings) {
    const paid = booking.status === 'confirmed';
    const changed = await Booking.updateOne(
      { _id: booking._id, status: booking.status },
      {
        $set: paid
          ? { status: 'cancelled', cancelledAt: new Date(), cancelReason: reason, refund: booking.total }
          : { status: 'expired' },
      },
    );
    await releaseSeats(booking._id);
    if (paid && changed.modifiedCount) {
      // The standard reason is English, and the message says the same already.
      const note = reason === CANCELLED_BY_OPERATOR ? '' : reason;
      await notifyBooking('trip_cancelled', booking, { extra: { refund: booking.total, note } });
    }
  }
  return bookings.filter((b) => b.status === 'confirmed').length;
}

/** `upcoming`, `completed`, or the booking's own status. */
function journeyState(booking, trip) {
  if (booking.status === 'pending' && booking.holdUntil <= new Date()) return 'expired';
  if (booking.status !== 'confirmed') return booking.status;
  return trip.arrivalAt <= new Date() ? 'completed' : 'upcoming';
}

async function describeBooking(booking) {
  const trip = await Trip.findById(booking.trip).populate('route bus');
  const stops = await tripStops(trip);
  const state = journeyState(booking, trip);
  const find = (list, name) => list.find((s) => s.name === name) || { name, time: null };
  return {
    id: String(booking._id),
    reference: booking.reference,
    state,
    trip: describeTrip(trip, 0),
    passengers: booking.passengers,
    boarding: find(stops.boarding, booking.boarding),
    dropping: find(stops.dropping, booking.dropping),
    contact: booking.contact,
    fare: booking.fare,
    tax: booking.tax,
    total: booking.total,
    holdUntil: booking.status === 'pending' ? booking.holdUntil : undefined,
    payment: booking.payment?.paidAt ? booking.payment : undefined,
    refund: booking.refund,
    cancelReason: booking.cancelReason,
    cancelledAt: booking.cancelledAt,
    refundNow: state === 'upcoming' ? refundFor(booking, trip.departureAt) : null,
    createdAt: booking.createdAt,
  };
}

module.exports = {
  CANCELLED_BY_OPERATOR,
  REFUND_RULES,
  refundFor,
  createBooking,
  payBooking,
  cancelBooking,
  cancelTripBookings,
  describeBooking,
  newReference,
};
