const express = require('express');
const { City, Route, Trip, Schedule } = require('../models/transport');
const { searchTrips, tripDetails } = require('../services/trips');
const check = require('../utils/validate');
const { fail } = require('../utils/http');

const router = express.Router();

router.get('/cities', async (req, res) => {
  const cities = await City.find().sort('name').lean();
  res.json(cities.map((c) => ({ name: c.name, state: c.state })));
});

/** Active routes with their cheapest fare and the number of daily buses. */
router.get('/routes', async (req, res) => {
  const [routes, fares] = await Promise.all([
    Route.find({ active: true }).sort('from to').lean(),
    Schedule.aggregate([
      { $match: { active: true } },
      { $group: { _id: '$route', fare: { $min: '$fare' }, buses: { $sum: 1 } } },
    ]),
  ]);
  const byRoute = new Map(fares.map((f) => [String(f._id), f]));
  res.json(
    routes.map((r) => ({
      id: String(r._id),
      from: r.from,
      to: r.to,
      distanceKm: r.distanceKm,
      durationMin: r.durationMin,
      fareFrom: byRoute.get(String(r._id))?.fare ?? null,
      buses: byRoute.get(String(r._id))?.buses ?? 0,
    })),
  );
});

router.get('/trips', async (req, res) => {
  const from = check.text(req.query.from, 'From', { field: 'from' });
  const to = check.text(req.query.to, 'To', { field: 'to' });
  if (from === to) fail(400, 'From and To must be different cities', { field: 'to' });
  res.json(await searchTrips(from, to, String(req.query.date || '')));
});

router.get('/trips/:id', async (req, res) => {
  const trip = await Trip.findById(check.id(req.params.id, 'Trip')).populate('route bus');
  if (!trip) fail(404, '{label} not found', { params: { label: 'Trip' } });
  res.json(await tripDetails(trip));
});

module.exports = router;
