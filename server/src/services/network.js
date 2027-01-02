const { createHash } = require('crypto');
const { Types } = require('mongoose');
const { Bus, City, Route, Schedule } = require('../models/transport');

const OPERATORS = ['Kaveri Lines', 'Neela Travels', 'Sahyadri Express', 'Orbit Coaches', 'Malabar Rider', 'Deccan Star'];

// departure time, seat type, AC, fare compared with the base, amenities
const SERVICES = [
  ['06:30', 'seater', true, 1, ['charging', 'water', 'tracking']],
  ['13:15', 'semi', false, 0.75, ['charging', 'water']],
  ['20:45', 'sleeper', true, 1.45, ['wifi', 'charging', 'blanket', 'water', 'reading-light', 'tracking']],
  ['22:30', 'sleeper', false, 1.1, ['charging', 'reading-light', 'tracking']],
  ['23:15', 'semi', true, 1.15, ['wifi', 'charging', 'blanket', 'water']],
];
const SHORT_SERVICE = ['17:45', 'seater', true, 1.05, ['charging', 'water']];

// The first part of a number plate, by state.
const PLATES = {
  Karnataka: 'KA01', 'Tamil Nadu': 'TN09', Kerala: 'KL07', Telangana: 'TS09', 'Andhra Pradesh': 'AP16',
  Maharashtra: 'MH01', Goa: 'GA07', Gujarat: 'GJ01', Delhi: 'DL01', Rajasthan: 'RJ14', 'Uttar Pradesh': 'UP80',
  'Himachal Pradesh': 'HP58', 'Madhya Pradesh': 'MP09', 'West Bengal': 'WB02',
};

const ROAD_FACTOR = 1.3; // roads are about this much longer than a straight line
const MINUTES_PER_KM = 1.15;
const FARE_PER_KM = 1.85;

const roundFare = (fare) => Math.round(fare / 10) * 10;

/** The daily buses of a route. Short routes have no sleeper buses. */
const servicesFor = (durationMin) =>
  durationMin > 300 ? SERVICES : [...SERVICES.filter(([, kind]) => kind !== 'sleeper'), SHORT_SERVICE];

const hash = (text) => createHash('sha256').update(text).digest();
const stableId = (text) => new Types.ObjectId(hash(text).subarray(0, 12));

function straightKm(a, b) {
  const rad = (degrees) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Distance, time and buses between two cities, worked out from their position. */
function planRoute(from, to) {
  const distanceKm = Math.max(20, Math.round(straightKm(from, to) * ROAD_FACTOR));
  const durationMin = Math.max(45, Math.round((distanceKm * MINUTES_PER_KM) / 15) * 15);
  const key = `${from.name}>${to.name}`;
  const start = hash(key)[31];
  return {
    route: { distanceKm, durationMin },
    services: servicesFor(durationMin).map(([departureTime, kind, ac, factor, amenities], i) => {
      const id = `${key}>${departureTime}`;
      const digest = hash(id);
      const letters = String.fromCharCode(65 + (digest[12] % 26), 65 + (digest[13] % 26));
      return {
        busId: stableId(`bus:${id}`),
        scheduleId: stableId(`schedule:${id}`),
        bus: {
          operator: OPERATORS[(start + i) % OPERATORS.length],
          number: `${PLATES[from.state] || 'KA01'} ${letters}${1000 + (digest.readUInt16BE(14) % 9000)}`,
          kind,
          ac,
          amenities,
        },
        departureTime,
        fare: Math.max(100, roundFare(distanceKm * FARE_PER_KM * factor)),
      };
    }),
  };
}

/**
 * Finds the route between two cities. If it is missing, it is added with its
 * daily buses, so that every pair of cities can be booked without a new seed.
 * Ids come from the names, so two searches at once write the same documents.
 * Routes that an admin made or closed stay as they are.
 */
async function findOrOpenRoute(from, to) {
  let route = await Route.findOne({ from, to });
  if (route && !route.auto) return route.active ? route : null;
  if (route && !route.active) return null;

  const cities = await City.find({ name: { $in: [from, to] } }).lean();
  const [a, b] = [from, to].map((name) => cities.find((city) => city.name === name));
  if (!a || !b || a === b || [a.lat, a.lng, b.lat, b.lng].some((n) => typeof n !== 'number')) return route;

  const plan = planRoute(a, b);
  // Already complete, which is the normal case.
  if (route && (await Schedule.countDocuments({ route: route._id })) >= plan.services.length) return route;

  const upsert = (_id, fields) => ({ updateOne: { filter: { _id }, update: { $setOnInsert: fields }, upsert: true } });
  const write = (Model, operations) =>
    Model.bulkWrite(operations, { ordered: false }).catch((error) => {
      if (error.code !== 11000) throw error; // another search was faster
    });
  await write(Route, [
    { updateOne: { filter: { from, to }, update: { $setOnInsert: { ...plan.route, auto: true } }, upsert: true } },
  ]);
  route = await Route.findOne({ from, to });
  await write(Bus, plan.services.map((s) => upsert(s.busId, s.bus)));
  await write(
    Schedule,
    plan.services.map((s) =>
      upsert(s.scheduleId, { route: route._id, bus: s.busId, departureTime: s.departureTime, fare: s.fare }),
    ),
  );
  return route;
}

module.exports = { OPERATORS, findOrOpenRoute, planRoute, roundFare, servicesFor };
