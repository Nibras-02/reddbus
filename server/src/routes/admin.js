const express = require('express');
const User = require('../models/User');
const { Board, BOARD_CATEGORIES, Post, Report } = require('../models/community');
const { Booking, Bus, City, Route, Schedule, Trip } = require('../models/transport');
const { requireAdmin } = require('../middleware/auth');
const { CANCELLED_BY_OPERATOR, cancelTripBookings } = require('../services/bookings');
const { notifyDelay } = require('../services/notifications');
const { ensureTrips, describeTrip } = require('../services/trips');
const check = require('../utils/validate');
const { fail, escapeRegex, paging } = require('../utils/http');
const { MINUTE, istDate, isRealDate } = require('../utils/time');

const router = express.Router();
router.use(requireAdmin);
router.use('/notifications', require('./admin-notifications'));

const findOr404 = async (Model, id, label) => {
  const item = await Model.findById(check.id(id, label));
  if (!item) fail(404, '{label} not found', { params: { label } });
  return item;
};

router.get('/overview', async (req, res) => {
  const [users, verified, confirmed, revenue, posts, openReports, routes, buses] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ emailVerified: true }),
    Booking.countDocuments({ status: 'confirmed' }),
    Booking.aggregate([
      { $match: { status: { $in: ['confirmed', 'cancelled'] } } },
      { $group: { _id: null, sum: { $sum: { $subtract: ['$total', '$refund'] } } } },
    ]),
    Post.countDocuments({ status: 'published' }),
    Report.countDocuments({ status: 'open' }),
    Route.countDocuments({ active: true }),
    Bus.countDocuments({ active: true }),
  ]);
  res.json({ users, verified, confirmed, revenue: revenue[0]?.sum || 0, posts, openReports, routes, buses });
});

/* Routes */
router.get('/routes', async (req, res) => {
  res.json(await Route.find().sort('from to'));
});

const readRoute = (body) => ({
  distanceKm: check.integer(body.distanceKm, 'Distance', { min: 1, max: 5000, field: 'distanceKm' }),
  durationMin: check.integer(body.durationMin, 'Duration', { min: 10, max: 6000, field: 'durationMin' }),
});

router.post('/routes', async (req, res) => {
  const body = req.body || {};
  const from = check.text(body.from, 'From', { field: 'from' });
  const to = check.text(body.to, 'To', { field: 'to' });
  if (from === to) fail(400, 'From and To must be different cities', { field: 'to' });
  if ((await City.countDocuments({ name: { $in: [from, to] } })) !== 2) {
    fail(400, 'Choose cities from the list', { field: 'from' });
  }
  res.status(201).json(await Route.create({ from, to, ...readRoute(body) }));
});

router.patch('/routes/:id', async (req, res) => {
  const route = await findOr404(Route, req.params.id, 'Route');
  const body = req.body || {};
  if ('distanceKm' in body) Object.assign(route, readRoute(body));
  if ('active' in body) route.active = Boolean(body.active);
  res.json(await route.save());
});

/* Buses */
const AMENITIES = ['wifi', 'charging', 'blanket', 'water', 'reading-light', 'toilet', 'tracking', 'snacks'];

router.get('/buses', async (req, res) => {
  res.json(await Bus.find().sort('operator number'));
});

const readBus = (body) => ({
  operator: check.text(body.operator, 'Operator', { min: 2, max: 60, field: 'operator' }),
  number: check.text(body.number, 'Bus number', { min: 4, max: 20, field: 'number' }).toUpperCase(),
  ac: Boolean(body.ac),
  amenities: Array.isArray(body.amenities) ? AMENITIES.filter((a) => body.amenities.includes(a)) : [],
});

router.post('/buses', async (req, res) => {
  const kind = check.oneOf(req.body?.kind, ['sleeper', 'seater', 'semi'], 'Seat type', 'kind');
  res.status(201).json(await Bus.create({ ...readBus(req.body), kind }));
});

// The seat type stays fixed, because existing tickets point to its seat numbers.
router.patch('/buses/:id', async (req, res) => {
  const bus = await findOr404(Bus, req.params.id, 'Bus');
  const body = req.body || {};
  if ('operator' in body) Object.assign(bus, readBus(body));
  if ('active' in body) {
    bus.active = Boolean(body.active);
    if (!bus.active) await Schedule.updateMany({ bus: bus._id }, { $set: { active: false } });
  }
  res.json(await bus.save());
});

/* Timetable */
router.get('/schedules', async (req, res) => {
  const list = await Schedule.find().populate('route bus').lean();
  list.sort((a, b) =>
    `${a.route.from}${a.route.to}${a.departureTime}`.localeCompare(`${b.route.from}${b.route.to}${b.departureTime}`),
  );
  res.json(list);
});

function readSchedule(body) {
  const departureTime = String(body.departureTime || '');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(departureTime)) {
    fail(400, 'Enter a valid departure time', { field: 'departureTime' });
  }
  const days = [...new Set((Array.isArray(body.days) ? body.days : []).map(Number))].filter(
    (d) => Number.isInteger(d) && d >= 0 && d <= 6,
  );
  if (!days.length) fail(400, 'Choose at least one day', { field: 'days' });
  return {
    departureTime,
    days: days.sort(),
    fare: check.integer(body.fare, 'Fare', { min: 50, max: 20000, field: 'fare' }),
  };
}

router.post('/schedules', async (req, res) => {
  const body = req.body || {};
  const route = await findOr404(Route, body.route, 'Route');
  const bus = await findOr404(Bus, body.bus, 'Bus');
  const schedule = await Schedule.create({ route: route._id, bus: bus._id, ...readSchedule(body) });
  res.status(201).json(await schedule.populate('route bus'));
});

/** Timetable edits also reach future trips that nobody has booked yet. */
router.patch('/schedules/:id', async (req, res) => {
  const schedule = await findOr404(Schedule, req.params.id, 'Schedule');
  const body = req.body || {};
  if ('departureTime' in body) Object.assign(schedule, readSchedule(body));
  if ('active' in body) schedule.active = Boolean(body.active);
  await schedule.save();

  const future = await Trip.find({ schedule: schedule._id, departureAt: { $gt: new Date() } }).select('_id');
  const ids = future.map((t) => t._id);
  const booked = await Booking.distinct('trip', {
    trip: { $in: ids },
    status: { $in: ['pending', 'confirmed'] },
  });
  await Trip.deleteMany({ _id: { $in: ids, $nin: booked }, status: 'scheduled' });
  res.json(await schedule.populate('route bus'));
});

/* Departures of one day */
router.get('/trips', async (req, res) => {
  const date = isRealDate(req.query.date) ? req.query.date : istDate();
  const route = await findOr404(Route, String(req.query.route || ''), 'Route');
  if (date >= istDate()) await ensureTrips(route, date);
  const trips = await Trip.find({ route: route._id, date }).populate('route bus').sort('departureAt');
  const counts = await Booking.aggregate([
    { $match: { trip: { $in: trips.map((t) => t._id) }, status: 'confirmed' } },
    { $group: { _id: '$trip', seats: { $sum: { $size: '$passengers' } } } },
  ]);
  const seats = new Map(counts.map((c) => [String(c._id), c.seats]));
  res.json(trips.map((t) => describeTrip(t, seats.get(String(t._id)) || 0)));
});

router.post('/trips/:id/delay', async (req, res) => {
  const trip = await findOr404(Trip, req.params.id, 'Trip');
  if (trip.status === 'cancelled') fail(409, 'This bus has been cancelled');
  if (trip.arrivalAt <= new Date()) fail(409, 'This trip is already over');
  const minutes = check.integer(req.body?.minutes, 'Delay', { min: 0, max: 1440, field: 'minutes' });
  const note = check.text(req.body?.note, 'Note', { max: 200, optional: true });
  // Always count from the planned time, so setting a delay twice does not add up.
  const plannedDeparture = trip.departureAt.getTime() - trip.delayMinutes * MINUTE;
  const plannedArrival = trip.arrivalAt.getTime() - trip.delayMinutes * MINUTE;
  const previousMinutes = trip.delayMinutes;
  trip.departureAt = new Date(plannedDeparture + minutes * MINUTE);
  trip.arrivalAt = new Date(plannedArrival + minutes * MINUTE);
  trip.delayMinutes = minutes;
  trip.status = minutes ? 'delayed' : 'scheduled';
  trip.note = note;
  await trip.save();
  await trip.populate('route bus');
  if (minutes !== previousMinutes) await notifyDelay(trip, previousMinutes);
  res.json(describeTrip(trip, 0));
});

router.post('/trips/:id/cancel', async (req, res) => {
  const trip = await findOr404(Trip, req.params.id, 'Trip');
  if (trip.departureAt <= new Date()) fail(409, 'This bus has already left');
  trip.status = 'cancelled';
  trip.note = check.text(req.body?.note, 'Note', { max: 200, optional: true }) || CANCELLED_BY_OPERATOR;
  await trip.save();
  const refunded = await cancelTripBookings(trip._id, trip.note);
  res.json({ ...describeTrip(await trip.populate('route bus'), 0), refunded });
});

/* Bookings and people */
router.get('/bookings', async (req, res) => {
  const { page, limit, skip } = paging(req.query, 20);
  const [items, total] = await Promise.all([
    Booking.find({ status: { $in: ['confirmed', 'cancelled'] } })
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .populate('user', 'name email')
      .populate({ path: 'trip', populate: 'route bus' }),
    Booking.countDocuments({ status: { $in: ['confirmed', 'cancelled'] } }),
  ]);
  res.json({
    page,
    total,
    hasMore: skip + items.length < total,
    items: items.map((b) => ({
      id: String(b._id),
      reference: b.reference,
      status: b.status,
      customer: b.user ? { name: b.user.name, email: b.user.email } : null,
      from: b.trip.route.from,
      to: b.trip.route.to,
      operator: b.trip.bus.operator,
      departureAt: b.trip.departureAt,
      seats: b.passengers.map((p) => p.seat),
      total: b.total,
      refund: b.refund,
    })),
  });
});

router.get('/users', async (req, res) => {
  const { page, limit, skip } = paging(req.query, 20);
  const q = String(req.query.q || '').trim().slice(0, 60);
  const pattern = new RegExp(escapeRegex(q), 'i');
  const filter = q ? { $or: [{ name: pattern }, { email: pattern }] } : {};
  const [items, total] = await Promise.all([
    User.find(filter).sort('-createdAt').skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ page, total, hasMore: skip + items.length < total, items: items.map((u) => u.toPrivate()) });
});

router.patch('/users/:id/role', async (req, res) => {
  const user = await findOr404(User, req.params.id, 'User');
  if (user._id.equals(req.user._id)) fail(400, 'You cannot change your own role');
  user.role = check.oneOf(req.body?.role, ['user', 'moderator', 'admin'], 'Role', 'role');
  await user.save();
  res.json(user.toPrivate());
});

/* Discussion boards */
router.get('/boards', async (req, res) => {
  res.json(await Board.find().sort('category order name'));
});

const readBoard = (body) => ({
  name: check.text(body.name, 'Name', { min: 3, max: 60, field: 'name' }),
  description: check.text(body.description, 'Description', { max: 160, optional: true, field: 'description' }),
  category: check.oneOf(body.category, BOARD_CATEGORIES, 'Topic', 'category'),
});

router.post('/boards', async (req, res) => {
  const board = readBoard(req.body || {});
  const slug = board.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) fail(400, 'Use English letters or numbers in the board name', { field: 'name' });
  res.status(201).json(await Board.create({ ...board, slug }));
});

router.patch('/boards/:id', async (req, res) => {
  const board = await findOr404(Board, req.params.id, 'Board');
  const body = req.body || {};
  if ('name' in body) Object.assign(board, readBoard(body));
  if ('active' in body) board.active = Boolean(body.active);
  res.json(await board.save());
});

module.exports = router;
