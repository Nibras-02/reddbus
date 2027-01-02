const { Schedule, Trip, City, SeatReservation } = require('../models/transport');
const { istDate, istMoment, addDays, weekday, isRealDate, MINUTE } = require('../utils/time');
const { seatCount, seatLayout, seatPrice } = require('./seats');
const { findOrOpenRoute } = require('./network');
const { fail } = require('../utils/http');

const BOOKING_WINDOW_DAYS = 90;
const STOP_GAP = 15 * MINUTE;

function assertBookableDate(date) {
  if (!isRealDate(date)) fail(400, 'Choose a valid travel date', { field: 'date' });
  const today = istDate();
  if (date < today || date > addDays(today, BOOKING_WINDOW_DAYS)) {
    fail(400, 'Choose a date within the next {days} days', {
      params: { days: BOOKING_WINDOW_DAYS },
      field: 'date',
    });
  }
}

function tripFromSchedule(schedule, route, date) {
  const departureAt = istMoment(date, schedule.departureTime);
  return {
    schedule: schedule._id,
    route: route._id,
    bus: schedule.bus._id || schedule.bus,
    date,
    departureAt,
    arrivalAt: new Date(departureAt.getTime() + route.durationMin * MINUTE),
    fare: schedule.fare,
  };
}

/** Creates the departures of one route and date from the timetable, if they are missing. */
async function ensureTrips(route, date) {
  const schedules = await Schedule.find({ route: route._id, active: true, days: weekday(date) });
  if (!schedules.length) return;
  await Trip.bulkWrite(
    schedules.map((schedule) => ({
      updateOne: {
        filter: { schedule: schedule._id, date },
        update: { $setOnInsert: tripFromSchedule(schedule, route, date) },
        upsert: true,
      },
    })),
    { ordered: false },
  ).catch((error) => {
    // Two searches at the same moment may both try to create it. One wins.
    if (error.code !== 11000) throw error;
  });
}

const activeSeatFilter = () => ({
  $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
});

function describeTrip(trip, taken) {
  const total = seatCount(trip.bus.kind);
  return {
    id: String(trip._id),
    routeId: String(trip.route._id),
    from: trip.route.from,
    to: trip.route.to,
    distanceKm: trip.route.distanceKm,
    date: trip.date,
    departureAt: trip.departureAt,
    arrivalAt: trip.arrivalAt,
    durationMin: Math.round((trip.arrivalAt - trip.departureAt) / MINUTE),
    fare: trip.fare,
    status: trip.status,
    delayMinutes: trip.delayMinutes,
    note: trip.note,
    bus: {
      operator: trip.bus.operator,
      number: trip.bus.number,
      kind: trip.bus.kind,
      ac: trip.bus.ac,
      amenities: trip.bus.amenities,
    },
    seatsTotal: total,
    seatsLeft: Math.max(0, total - taken),
  };
}

async function searchTrips(from, to, date) {
  assertBookableDate(date);
  const route = await findOrOpenRoute(from, to);
  if (!route) return { route: null, trips: [] };
  await ensureTrips(route, date);
  const trips = await Trip.find({
    route: route._id,
    date,
    status: { $ne: 'cancelled' },
    departureAt: { $gt: new Date() },
  })
    .populate('route bus')
    .sort('departureAt');
  const counts = await SeatReservation.aggregate([
    { $match: { trip: { $in: trips.map((t) => t._id) }, ...activeSeatFilter() } },
    { $group: { _id: '$trip', taken: { $sum: 1 } } },
  ]);
  const taken = new Map(counts.map((c) => [String(c._id), c.taken]));
  return {
    route: { id: String(route._id), distanceKm: route.distanceKm, durationMin: route.durationMin },
    trips: trips.map((trip) => describeTrip(trip, taken.get(String(trip._id)) || 0)),
  };
}

/** Boarding points run after departure, dropping points run up to arrival. */
async function tripStops(trip) {
  const cities = await City.find({ name: { $in: [trip.route.from, trip.route.to] } });
  const stopsOf = (name) => {
    const stops = cities.find((c) => c.name === name)?.stops || [];
    return stops.length ? stops : [name];
  };
  const drops = stopsOf(trip.route.to);
  return {
    boarding: stopsOf(trip.route.from).map((name, i) => ({
      name,
      time: new Date(trip.departureAt.getTime() + i * STOP_GAP),
    })),
    dropping: drops.map((name, i) => ({
      name,
      time: new Date(trip.arrivalAt.getTime() - (drops.length - 1 - i) * STOP_GAP),
    })),
  };
}

async function tripDetails(trip) {
  const taken = await SeatReservation.find({ trip: trip._id, ...activeSeatFilter() });
  const byId = new Map(taken.map((t) => [t.seat, t]));
  const seats = seatLayout(trip.bus.kind).map((seat) => ({
    ...seat,
    price: seatPrice(trip.bus.kind, seat, trip.fare),
    taken: byId.has(seat.id),
    takenBy: byId.get(seat.id)?.gender === 'female' ? 'female' : undefined,
  }));
  return { ...describeTrip(trip, taken.length), seats, ...(await tripStops(trip)) };
}

module.exports = {
  BOOKING_WINDOW_DAYS,
  ensureTrips,
  searchTrips,
  describeTrip,
  tripDetails,
  tripStops,
};
