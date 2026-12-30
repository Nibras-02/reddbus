const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, startDb, stopDb, newMember, tomorrow } = require('./helpers');
const { Booking, SeatReservation, Trip } = require('../src/models/transport');
const { refundFor } = require('../src/services/bookings');

let base;
let trip;
before(async () => {
  base = await startDb();
  const res = await request(app).get('/api/trips').query({ from: 'Bengaluru', to: 'Chennai', date: tomorrow() }).expect(200);
  [trip] = res.body.trips;
});
after(stopDb);

const order = (seats) => ({
  tripId: trip.id,
  passengers: seats.map((seat) => ({ seat, name: 'Asha K', age: 30, gender: 'female' })),
  boarding: 'Majestic',
  dropping: 'Koyambedu',
  email: 'asha@test.example',
  phone: '9876543210',
});

test('search creates each departure only once', async () => {
  const query = { from: 'Bengaluru', to: 'Chennai', date: tomorrow() };
  await Promise.all(Array.from({ length: 5 }, () => request(app).get('/api/trips').query(query).expect(200)));
  assert.equal(await Trip.countDocuments(), 1);
  assert.equal(trip.seatsLeft, 36);
  assert.equal(new Date(trip.departureAt).toISOString(), new Date(`${tomorrow()}T20:45:00+05:30`).toISOString());
});

test('search refuses past, far and impossible dates', async () => {
  for (const date of ['2020-01-01', '2999-01-01', '2026-02-31', 'tomorrow', '']) {
    await request(app).get('/api/trips').query({ from: 'Bengaluru', to: 'Chennai', date }).expect(400);
  }
});

test('booking needs a login', async () => {
  await request(app).post('/api/bookings').send(order(['L1'])).expect(401);
});

test('when two people want the same seat at the same time, only one gets it', async () => {
  const people = await Promise.all([newMember(), newMember(), newMember()]);
  const results = await Promise.all(people.map(({ client }) => client.post('/api/bookings').send(order(['L4', 'L5']))));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
  assert.equal(await SeatReservation.countDocuments({ trip: trip.id, seat: { $in: ['L4', 'L5'] } }), 2);
});

test('book, pay, see the ticket, cancel, and the seat is free again', async () => {
  const { client } = await newMember();
  const created = await client.post('/api/bookings').send(order(['L1', 'U1'])).expect(201);
  // Lower berth 900 + 100, upper berth 900, plus 5% tax.
  assert.equal(created.body.total, Math.round(1900 * 1.05));
  assert.equal(created.body.state, 'pending');

  const [first, second] = await Promise.all([
    client.post(`/api/bookings/${created.body.id}/pay`).send({ method: 'upi' }),
    client.post(`/api/bookings/${created.body.id}/pay`).send({ method: 'upi' }),
  ]);
  assert.deepEqual([first.status, second.status], [200, 200]);
  const paid = await client.get(`/api/bookings/${created.body.id}`).expect(200);
  assert.equal(paid.body.state, 'upcoming');
  let seat = (await request(app).get(`/api/trips/${trip.id}`)).body.seats.find((s) => s.id === 'L1');
  assert.equal(seat.taken, true);

  const cancelled = await client.post(`/api/bookings/${created.body.id}/cancel`).send({}).expect(200);
  assert.equal(cancelled.body.state, 'cancelled');
  assert.ok(cancelled.body.refund > 0);
  seat = (await request(app).get(`/api/trips/${trip.id}`)).body.seats.find((s) => s.id === 'L1');
  assert.equal(seat.taken, false);
  await client.post(`/api/bookings/${created.body.id}/cancel`).send({}).expect(409);
});

test('an expired hold cannot be paid and frees the seat', async () => {
  const { client } = await newMember();
  const created = await client.post('/api/bookings').send(order(['L7'])).expect(201);
  const past = new Date(Date.now() - 1000);
  await Booking.updateOne({ _id: created.body.id }, { holdUntil: past });
  await SeatReservation.updateMany({ booking: created.body.id }, { expiresAt: past });
  await client.post(`/api/bookings/${created.body.id}/pay`).send({ method: 'upi' }).expect(409);
  const other = await newMember();
  await other.client.post('/api/bookings').send(order(['L7'])).expect(201);
});

test('people cannot open or cancel the booking of somebody else', async () => {
  const owner = await newMember();
  const stranger = await newMember();
  const { body } = await owner.client.post('/api/bookings').send(order(['L8'])).expect(201);
  await stranger.client.get(`/api/bookings/${body.id}`).expect(404);
  await stranger.client.post(`/api/bookings/${body.id}/cancel`).send({}).expect(404);
});

test('bad seats and passenger details are refused', async () => {
  const { client } = await newMember();
  await client.post('/api/bookings').send(order(['Z9'])).expect(400);
  await client.post('/api/bookings').send(order(['L9', 'L9'])).expect(400);
  await client.post('/api/bookings').send(order(['L1', 'L2', 'L3', 'L9', 'L10', 'L11', 'L12'])).expect(400);
  await client.post('/api/bookings').send({ ...order(['L9']), phone: '12345' }).expect(400);
  await client.post('/api/bookings').send({ ...order(['L9']), boarding: 'Nowhere' }).expect(400);
});

test('refund follows the hours before departure', () => {
  const now = new Date();
  const inHours = (h) => new Date(now.getTime() + h * 3600000);
  const percent = (h) => refundFor({ total: 1000 }, inHours(h), now)?.percent ?? null;
  assert.deepEqual([30, 24, 13, 5, 1, -1].map(percent), [90, 90, 50, 25, 0, null]);
});

test('admin can delay and cancel a trip, and passengers get everything back', async () => {
  const admin = await newMember({ role: 'admin' });
  const { client } = await newMember();
  const { body } = await client.post('/api/bookings').send(order(['U5'])).expect(201);
  await client.post(`/api/bookings/${body.id}/pay`).send({ method: 'card' }).expect(200);

  await client.post(`/api/admin/trips/${trip.id}/delay`).send({ minutes: 30 }).expect(403);
  await admin.client.post(`/api/admin/trips/${trip.id}/delay`).send({ minutes: 30 }).expect(200);
  const delayed = await admin.client.post(`/api/admin/trips/${trip.id}/delay`).send({ minutes: 45 }).expect(200);
  assert.equal(new Date(delayed.body.departureAt) - new Date(trip.departureAt), 45 * 60000);

  const cancelled = await admin.client.post(`/api/admin/trips/${trip.id}/cancel`).send({}).expect(200);
  assert.equal(cancelled.body.refunded, 1);
  const after = await client.get(`/api/bookings/${body.id}`).expect(200);
  assert.equal(after.body.refund, after.body.total);
});

test('a timetable change moves unbooked future trips', async () => {
  const admin = await newMember({ role: 'admin' });
  const query = { from: 'Bengaluru', to: 'Chennai', date: '' };
  const { addDays, istDate } = require('../src/utils/time');
  query.date = addDays(istDate(), 5);
  await request(app).get('/api/trips').query(query).expect(200);
  await admin.client
    .patch(`/api/admin/schedules/${base.schedule._id}`)
    .send({ departureTime: '21:15', fare: 950, days: [0, 1, 2, 3, 4, 5, 6] })
    .expect(200);
  const { body } = await request(app).get('/api/trips').query(query).expect(200);
  assert.equal(body.trips.length, 1);
  assert.equal(body.trips[0].fare, 950);
});
