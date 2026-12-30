process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-longer-than-32-characters';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/reddbus_test';

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { connectDb } = require('../src/config/db');
const User = require('../src/models/User');
const { Board } = require('../src/models/community');
const { Bus, City, Route, Schedule } = require('../src/models/transport');
const { outbox } = require('../src/services/mailer');
const { settled } = require('../src/utils/background');
const { addDays, istDate } = require('../src/utils/time');

const PASSWORD = 'Travel123';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);

async function startDb() {
  await connectDb();
  if (!mongoose.connection.name.endsWith('_test')) throw new Error('Tests need a database that ends with _test');
  await mongoose.connection.dropDatabase();
  for (const model of Object.values(mongoose.models)) {
    await model.init();
    await model.createIndexes();
  }
  await City.create([
    { name: 'Bengaluru', state: 'Karnataka', stops: ['Majestic', 'Silk Board'] },
    { name: 'Chennai', state: 'Tamil Nadu', stops: ['Guindy', 'Koyambedu'] },
  ]);
  const route = await Route.create({ from: 'Bengaluru', to: 'Chennai', distanceKm: 346, durationMin: 390 });
  const bus = await Bus.create({ operator: 'Kaveri Lines', number: 'KA01 A1', kind: 'sleeper' });
  const schedule = await Schedule.create({ route: route._id, bus: bus._id, departureTime: '20:45', fare: 900 });
  await Board.create({ slug: 'south-routes', name: 'South India routes', category: 'routes' });
  return { route, bus, schedule };
}

const stopDb = async () => {
  await settled();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};

let counter = 0;
/** Registers through the API and returns a client that keeps the session cookie. */
async function newMember({ verified = true, role = 'user', name } = {}) {
  counter += 1;
  const email = `member${counter}@test.example`;
  const client = request.agent(app);
  const res = await client.post('/api/auth/register').send({ name: name || `Member ${counter}`, email, password: PASSWORD });
  if (res.status !== 201) throw new Error(`Register failed: ${JSON.stringify(res.body)}`);
  if (verified) {
    const { code } = outbox.findLast((mail) => mail.to === email);
    await client.post('/api/auth/verify-email').send({ code }).expect(200);
  }
  if (role !== 'user') await User.updateOne({ email }, { $set: { role } });
  return { client, email, id: res.body.user.id };
}

const samplePost = (extra = {}) => ({
  kind: 'story',
  title: 'A quiet night bus',
  body: 'The bus left on time and I slept well until the morning.',
  board: 'south-routes',
  ...extra,
});

const tomorrow = () => addDays(istDate(), 1);

module.exports = { app, request, outbox, startDb, stopDb, newMember, samplePost, tomorrow, PASSWORD, JPEG };
