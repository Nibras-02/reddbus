const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { app, startDb, stopDb } = require('./helpers');
const { Bus, City, Route, Schedule } = require('../src/models/transport');
const { planRoute } = require('../src/services/network');
const { addDays, istDate } = require('../src/utils/time');
const { cities } = require('../scripts/seed-data');

const search = (from, to, date) => request(app).get('/api/trips').query({ from, to, date });

test.before(async () => {
  await startDb();
  await City.deleteMany({});
  await City.create(cities.map(([name, state, lat, lng, stops]) => ({ name, state, lat, lng, stops })));
});
test.after(stopDb);

test('a pair without a route gets the same daily buses on every date of the next 90 days', async () => {
  for (let day = 1; day <= 90; day += 1) {
    const { body } = await search('Bengaluru', 'Ahmedabad', addDays(istDate(), day)).expect(200);
    assert.equal(body.trips.length, 5, `day ${day}`);
  }
  await search('Bengaluru', 'Ahmedabad', addDays(istDate(), 91)).expect(400);
  assert.equal(await Route.countDocuments({ from: 'Bengaluru', to: 'Ahmedabad' }), 1);
});

test('searches at the same moment do not create double buses', async () => {
  const date = addDays(istDate(), 3);
  await Promise.all(Array.from({ length: 8 }, () => search('Kochi', 'Delhi', date).expect(200)));
  const route = await Route.findOne({ from: 'Kochi', to: 'Delhi' });
  assert.equal(await Schedule.countDocuments({ route: route._id }), 5);
  assert.equal((await search('Kochi', 'Delhi', date)).body.trips.length, 5);
});

test('every pair of cities has buses, and no number plate is used twice', async () => {
  const numbers = new Set();
  let count = 0;
  for (const from of cities) {
    for (const to of cities) {
      if (from === to) continue;
      const { body } = await search(from[0], to[0], addDays(istDate(), 1)).expect(200);
      assert.ok(body.trips.length >= 4 || (from[0] === 'Bengaluru' && to[0] === 'Chennai'), `${from[0]} to ${to[0]}`);
      const [a, b] = [from, to].map(([name, state, lat, lng]) => ({ name, state, lat, lng }));
      for (const service of planRoute(a, b).services) numbers.add(service.bus.number) && (count += 1);
    }
  }
  assert.equal(numbers.size, count);
  assert.equal(await Bus.countDocuments(), await Schedule.countDocuments());
});

test('a route that an admin closed stays closed, and unknown cities find nothing', async () => {
  await Route.updateOne({ from: 'Kochi', to: 'Delhi' }, { $set: { active: false } });
  assert.deepEqual((await search('Kochi', 'Delhi', addDays(istDate(), 4))).body.trips, []);
  assert.deepEqual((await search('Kochi', 'Atlantis', addDays(istDate(), 4))).body, { route: null, trips: [] });
  assert.equal(await Route.countDocuments({ to: 'Atlantis' }), 0);
});
