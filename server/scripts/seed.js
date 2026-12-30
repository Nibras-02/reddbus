/**
 * Fills the database with cities, buses, boards and sample members.
 *
 *   npm run seed             adds what is missing, safe to run again
 *   npm run seed -- --reset  deletes everything in the ReddBus database first
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { assertConfig } = require('../src/config/env');
const { connectDb } = require('../src/config/db');
const User = require('../src/models/User');
const { Board, Comment, Like, Photo, Post } = require('../src/models/community');
const { Booking, Bus, City, Route, Schedule, Trip } = require('../src/models/transport');
const { refreshPost } = require('../src/services/community');
const { newReference } = require('../src/services/bookings');
const { DAY, HOUR, MINUTE, addDays, istDate, istMoment } = require('../src/utils/time');
const data = require('./seed-data');
const photoCredits = require('./photos/credits.json');

const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * HOUR);
const roundFare = (fare) => Math.round(fare / 10) * 10;

async function seedTransport() {
  await City.bulkWrite(
    data.cities.map(([name, state, lat, lng, stops]) => ({
      updateOne: { filter: { name }, update: { $setOnInsert: { state, lat, lng, stops } }, upsert: true },
    })),
  );
  if (await Route.exists({})) return;

  let busNumber = 1000;
  for (const [index, [a, b, distanceKm, durationMin, baseFare]] of data.routes.entries()) {
    const pair = [
      await Route.create({ from: a, to: b, distanceKm, durationMin }),
      await Route.create({ from: b, to: a, distanceKm, durationMin }),
    ];
    // Short routes have no sleeper buses. Every route gets at least three departures.
    const services = data.services.filter(([, kind]) => durationMin > 300 || kind !== 'sleeper');
    const short = durationMin <= 300 ? [['17:45', 'seater', true, 1.05, ['charging', 'water']]] : [];
    for (const [i, [departureTime, kind, ac, factor, amenities]] of [...services, ...short].entries()) {
      for (const route of pair) {
        busNumber += 7;
        const bus = await Bus.create({
          operator: data.operators[(index + i) % data.operators.length],
          number: `${data.plates[a] || 'KA01'} ${'ABCDEFGH'[index % 8]}${busNumber}`,
          kind,
          ac,
          amenities,
        });
        await Schedule.create({ route: route._id, bus: bus._id, departureTime, fare: roundFare(baseFare * factor) });
      }
    }
  }
}

async function seedMembers() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !DEMO_PASSWORD) {
    throw new Error('ADMIN_EMAIL, ADMIN_PASSWORD and DEMO_PASSWORD are needed. Run "npm run setup" first.');
  }
  const create = async (email, password, fields) =>
    (await User.findOne({ email: email.toLowerCase() })) ||
    User.create({ email, passwordHash: await bcrypt.hash(password, 11), ...fields });

  await create(ADMIN_EMAIL, ADMIN_PASSWORD, { name: 'ReddBus Admin', role: 'admin', emailVerified: true });
  const users = {};
  for (const [key, name, emailVerified, homeCity, bio] of data.members) {
    users[key] = await create(`${key}@reddbus.example`, DEMO_PASSWORD, { name, emailVerified, homeCity, bio });
  }
  return users;
}

async function seedCommunity(users) {
  await Board.bulkWrite(
    data.boards.map(([slug, name, category, description], i) => ({
      updateOne: { filter: { slug }, update: { $setOnInsert: { name, category, description, order: i } }, upsert: true },
    })),
  );
  if (await Post.exists({})) return;

  const boards = new Map((await Board.find()).map((b) => [b.slug, b._id]));
  const created = [];
  for (const [author, board, kind, title, body, from, to, photo, days, likers] of data.posts) {
    const post = new Post({
      author: users[author]._id, board: boards.get(board), kind, title, body, from, to, createdAt: ago(days),
    });
    if (photo) {
      const file = await Photo.create({
        owner: users[author]._id,
        post: post._id,
        contentType: 'image/jpeg',
        data: fs.readFileSync(path.join(__dirname, 'photos', `${photo}.jpg`)),
      });
      post.photos = [file._id];
      post.photoCredit = photoCredits[photo];
    }
    post.featured = created.length === 3;
    await post.save();
    await Like.insertMany(
      likers.map((key, i) => ({
        user: users[key]._id, targetType: 'post', target: post._id, post: post._id, createdAt: ago(days, -3 - i),
      })),
    );
    created.push({ post, days });
  }
  for (const [index, author, body, replies] of data.comments) {
    const { post, days } = created[index];
    const parent = await Comment.create({
      post: post._id, author: users[author]._id, body, createdAt: ago(days, -5),
    });
    for (const [replyAuthor, text] of replies) {
      await Comment.create({
        post: post._id, author: users[replyAuthor]._id, parent: parent._id, body: text, createdAt: ago(days, -7),
      });
    }
  }
  for (const { post } of created) await refreshPost(post._id);
}

/** One finished journey, so "Write about this trip" can be tried at once. */
async function seedPastJourney(user) {
  if (await Booking.exists({ user: user._id })) return;
  const route = await Route.findOne({ from: 'Kochi', to: 'Munnar' });
  const schedule = await Schedule.findOne({ route: route._id }).sort('departureTime');
  const date = addDays(istDate(), -4);
  const departureAt = istMoment(date, schedule.departureTime);
  const trip = await Trip.findOneAndUpdate(
    { schedule: schedule._id, date },
    {
      $setOnInsert: {
        route: route._id,
        bus: schedule.bus,
        departureAt,
        arrivalAt: new Date(departureAt.getTime() + route.durationMin * MINUTE),
        fare: schedule.fare,
      },
    },
    { upsert: true, returnDocument: 'after' },
  );
  const tax = Math.round(schedule.fare * 0.05);
  await Booking.create({
    reference: newReference(),
    user: user._id,
    trip: trip._id,
    passengers: [{ seat: '3D', name: user.name, age: 27, gender: 'female', price: schedule.fare }],
    boarding: 'Vyttila Hub',
    dropping: 'Munnar Town',
    contact: { email: user.email, phone: '9000000000' },
    fare: schedule.fare,
    tax,
    total: schedule.fare + tax,
    status: 'confirmed',
    payment: { method: 'upi', reference: 'DEMOSAMPLE', paidAt: ago(6) },
    createdAt: ago(6),
  });
}

async function main() {
  assertConfig();
  await connectDb();
  const { name, host } = mongoose.connection;
  console.log(`Database: ${name} on ${host}`);
  if (process.argv.includes('--reset')) {
    if (!['127.0.0.1', 'localhost'].includes(host)) {
      throw new Error('--reset only works on your own computer, so the live data cannot be deleted by mistake.');
    }
    await mongoose.connection.dropDatabase();
    console.log('Old data deleted.');
  }
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  if (process.argv.includes('--reset')) {
    await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
  }
  await seedTransport();
  const users = await seedMembers();
  await seedCommunity(users);
  await seedPastJourney(users.demo);
  console.log(
    `Ready: ${await City.countDocuments()} cities, ${await Route.countDocuments()} routes, ` +
      `${await Schedule.countDocuments()} daily buses, ${await Board.countDocuments()} boards, ` +
      `${await Post.countDocuments()} posts.`,
  );
  console.log(`Admin login: ${process.env.ADMIN_EMAIL}`);
  console.log('Verified member: demo@reddbus.example   Unverified member: newbie@reddbus.example');
  console.log('The passwords are ADMIN_PASSWORD and DEMO_PASSWORD in server/.env');
}

main()
  .catch((error) => {
    console.error(`\nThe sample data could not be added.\n${error.message}\n`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
