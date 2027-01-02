const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, outbox, startDb, stopDb, newMember, tomorrow } = require('./helpers');
const User = require('../src/models/User');
const { Booking, Trip } = require('../src/models/transport');
const { Campaign, Delivery, Notification, PushDevice } = require('../src/models/notifications');
const { LANGUAGE_CODES, TEXTS } = require('../src/i18n/notifications');
const mailer = require('../src/services/mailer');
const push = require('../src/services/push');
const { MAX_ATTEMPTS, sendDue } = require('../src/services/delivery');
const { createReminders, runDueWork } = require('../src/services/notifications');
const { stopOffersToken } = require('../src/services/messages');
const { settled } = require('../src/utils/background');
const { HOUR, MINUTE, addDays } = require('../src/utils/time');

const SUBSCRIPTION = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/device-1',
  keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) },
};

let admin;
let trip;
let pushed;
before(async () => {
  await startDb();
  admin = await newMember({ role: 'admin' });
  const res = await request(app).get('/api/trips').query({ from: 'Bengaluru', to: 'Chennai', date: tomorrow() });
  [trip] = res.body.trips;
});
beforeEach(() => {
  pushed = [];
  outbox.length = 0;
  mailer.testFailure = null;
  push.testSend = async (device, payload) => pushed.push({ device, payload });
});
after(stopDb);

const mails = () => outbox.filter((mail) => mail.subject);
let row = 0;
/** Books and pays one seat, and waits until the messages are out. */
async function buyTicket(member, tripId = trip.id) {
  row += 1;
  const created = await member.client.post('/api/bookings').send({
    tripId,
    passengers: [{ seat: `L${row}`, name: 'Asha K', age: 30, gender: 'female' }],
    boarding: 'Silk Board',
    dropping: 'Koyambedu',
    email: member.email,
    phone: '9876543210',
  }).expect(201);
  await member.client.post(`/api/bookings/${created.body.id}/pay`).send({ method: 'upi' }).expect(200);
  await settled();
  return created.body;
}
const history = async (member, query = {}) =>
  (await member.client.get('/api/notifications').query(query).expect(200)).body;
const settings = (member, change) => member.client.patch('/api/notifications/settings').send(change).expect(200);
const addDevice = (member, endpoint = SUBSCRIPTION.endpoint) =>
  member.client.post('/api/notifications/devices').send({ subscription: { ...SUBSCRIPTION, endpoint }, name: 'Chrome' });

test('a paid ticket sends one email and one push message, and is in the history', async () => {
  const member = await newMember();
  await addDevice(member).expect(201);
  outbox.length = 0;
  const booking = await buyTicket(member);
  // Paying again changes nothing and sends nothing.
  await member.client.post(`/api/bookings/${booking.id}/pay`).send({ method: 'upi' }).expect(200);
  await settled();

  assert.equal(mails().length, 1);
  assert.equal(mails()[0].to, member.email);
  assert.match(mails()[0].subject, /Booking confirmed: Bengaluru to Chennai/);
  assert.match(mails()[0].text, new RegExp(booking.reference));
  // Silk Board is the second stop, 15 minutes after the first one at 8:45 pm.
  assert.match(mails()[0].text, /Silk Board, .*9:00\spm/i);
  assert.equal(pushed.length, 1);
  assert.equal(pushed[0].payload.url, `/booking/${booking.id}`);

  const { items, unread } = await history(member);
  assert.equal(unread, 1);
  assert.equal(items[0].type, 'booking_confirmed');
  assert.deepEqual(items[0].deliveries.map((d) => [d.channel, d.status]), [['email', 'sent'], ['push', 'sent']]);

  await member.client.post('/api/notifications/read').send({ id: items[0].id }).expect(200);
  assert.equal((await member.client.get('/api/notifications/unread')).body.unread, 0);
});

test('cancelling a ticket tells the refund', async () => {
  const member = await newMember();
  const booking = await buyTicket(member);
  outbox.length = 0;
  const { body } = await member.client.post(`/api/bookings/${booking.id}/cancel`).send({}).expect(200);
  await settled();
  assert.match(mails()[0].subject, /Booking cancelled/);
  assert.ok(mails()[0].text.includes(`₹${body.refund.toLocaleString('en-IN')}`));
});

test('a delay, a new time and a cancelled bus reach every passenger, but only when something changes', async () => {
  const people = [await newMember(), await newMember()];
  for (const person of people) await buyTicket(person);
  const delay = (minutes) => admin.client.post(`/api/admin/trips/${trip.id}/delay`).send({ minutes }).expect(200).then(settled);
  const newMail = async (work) => {
    outbox.length = 0;
    await work();
    return mails().filter((m) => people.some((p) => p.email === m.to));
  };

  let list = await newMail(() => delay(45));
  assert.equal(list.length, 2);
  assert.match(list[0].text, /45 minutes late.*9:45\spm.*Before: .*9:00\spm/i);
  assert.equal((await newMail(() => delay(45))).length, 0);
  list = await newMail(() => delay(0));
  assert.match(list[0].subject, /Back on time/);

  const other = await request(app).get('/api/trips').query({ from: 'Bengaluru', to: 'Chennai', date: addDays(tomorrow(), 1) });
  const secondTrip = other.body.trips[0].id;
  await buyTicket(people[0], secondTrip);
  list = await newMail(() => admin.client.post(`/api/admin/trips/${secondTrip}/cancel`).send({}).expect(200).then(settled));
  assert.equal(list.length, 1);
  assert.match(list[0].text, /full price back: ₹/);
});

test('settings switch channels and topics off, and the history still shows the event', async () => {
  const member = await newMember();
  await addDevice(member, `${SUBSCRIPTION.endpoint}-2`);
  await settings(member, { push: false, topics: { booking: { email: false } } });
  outbox.length = 0;
  await buyTicket(member);
  assert.equal(mails().length, 0);
  assert.equal(pushed.length, 0);
  const { items } = await history(member);
  assert.deepEqual(items[0].deliveries.map((d) => d.code), ['switched-off', 'switched-off']);

  // Wrong types and unknown names change nothing.
  const { body } = await settings(member, { email: 'no', topics: { hack: { email: false } }, reminderHours: [3, 999, 1] });
  assert.equal(body.email, true);
  assert.deepEqual(body.reminderHours, [3, 1]);
});

test('reminders come once, at the chosen time, and not for a time that was over at booking', async () => {
  const member = await newMember();
  const booking = await buyTicket(member);
  const late = await newMember();
  const lateBooking = await buyTicket(late);
  const { departureAt } = await Trip.findById(trip.id);
  const at = (hours) => new Date(departureAt - hours * HOUR);
  await Booking.updateOne({ _id: booking.id }, { $set: { 'payment.paidAt': at(30) } });
  await Booking.updateOne({ _id: lateBooking.id }, { $set: { 'payment.paidAt': at(10) } });
  const count = (person) => Notification.countDocuments({ user: person.id, type: 'trip_reminder' });

  await createReminders(at(24.5));
  assert.equal(await count(member), 0);
  await createReminders(at(23.9));
  await createReminders(at(23.8));
  assert.equal(await count(member), 1);
  assert.equal(await count(late), 0);
  await Promise.all([createReminders(at(2.9)), createReminders(at(2.9))]);
  assert.equal(await count(member), 2);
  assert.equal(await count(late), 1);
  await createReminders(new Date(departureAt.getTime() + MINUTE));
  assert.equal(await count(member), 2);
  await settled();
});

test('a failed email is tried again after longer and longer waits, then marked as failed', async () => {
  const member = await newMember();
  mailer.testFailure = new Error('connect ECONNREFUSED');
  await buyTicket(member);
  const read = async () => (await history(member)).items[0].deliveries.find((d) => d.channel === 'email');
  let email = await read();
  assert.equal(email.status, 'retrying');
  assert.ok(email.nextAttemptAt);

  // Nothing happens before the time has come.
  await sendDue({ filter: { user: member.id } });
  assert.equal((await read()).attempts, 1);
  for (let i = 1; i < MAX_ATTEMPTS; i += 1) {
    const { nextAttemptAt } = await read();
    await sendDue({ filter: { user: member.id }, now: () => new Date(nextAttemptAt) });
  }
  email = await read();
  assert.equal(email.status, 'failed');
  assert.equal(email.attempts, MAX_ATTEMPTS);

  mailer.testFailure = null;
  const stranger = await newMember();
  await stranger.client.post(`/api/notifications/deliveries/${email.id}/retry`).expect(409);
  const { body } = await member.client.post(`/api/notifications/deliveries/${email.id}/retry`).expect(200);
  assert.equal(body.status, 'sent');
  await member.client.post(`/api/notifications/deliveries/${email.id}/retry`).expect(409);
});

test('an address that the mail server refuses is not tried again', async () => {
  const member = await newMember();
  mailer.testFailure = Object.assign(new Error('550 5.1.1 no such user'), { responseCode: 550 });
  await buyTicket(member);
  const { items } = await history(member);
  const email = items[0].deliveries.find((d) => d.channel === 'email');
  assert.deepEqual([email.status, email.code, email.attempts], ['failed', 'address-refused', 1]);
});

test('two servers never send the same message twice, and a stopped server loses nothing', async () => {
  const member = await newMember();
  const { body } = await member.client.post('/api/notifications/test').expect(201);
  await settled();
  const filter = { notification: body.id, channel: 'email' };
  await Delivery.updateOne(filter, { $set: { status: 'queued', nextAttemptAt: new Date(0) } });
  outbox.length = 0;
  await Promise.all([sendDue({ filter }), sendDue({ filter }), sendDue({ filter })]);
  assert.equal(mails().length, 1);

  await Delivery.updateOne(filter, { $set: { status: 'sending', lockedUntil: new Date(Date.now() - 1) } });
  await sendDue({ filter });
  assert.equal(mails().length, 2);
});

test('push: devices, receipts, and devices that are gone', async () => {
  const member = await newMember();
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://169.254.169.254/x', 'https://fcm.googleapis.com.evil.example/x', 'nonsense']) {
    await addDevice(member, endpoint).expect(400);
  }
  await addDevice(member, `${SUBSCRIPTION.endpoint}-3`).expect(201);
  await member.client.post('/api/notifications/test').expect(201);
  await settled();
  const { receipt } = pushed[0].payload;
  const state = async () => (await history(member)).items[0].deliveries.find((d) => d.channel === 'push').status;
  assert.equal(await state(), 'sent');
  await request(app).post('/api/notifications/receipt').send({ receipt }).expect(200);
  assert.equal(await state(), 'delivered');
  await request(app).post('/api/notifications/receipt').send({ receipt, opened: true }).expect(200);
  await request(app).post('/api/notifications/receipt').send({ receipt }).expect(200);
  assert.equal(await state(), 'opened');
  assert.equal((await history(member)).unread, 0);

  // The same browser with another member moves to that member.
  const other = await newMember();
  await addDevice(other, `${SUBSCRIPTION.endpoint}-3`).expect(201);
  assert.equal(await PushDevice.countDocuments({ user: member.id }), 0);

  push.testSend = async () => { throw Object.assign(new Error('gone'), { statusCode: 410 }); };
  await other.client.post('/api/notifications/test').expect(201);
  await settled();
  assert.equal(await PushDevice.countDocuments({ user: other.id }), 0);
  assert.equal((await history(other)).items[0].deliveries.find((d) => d.channel === 'push').code, 'no-device');
});

test('offers go only to members who asked for them, in their language, and one link stops them', async () => {
  const yes = await newMember();
  const no = await newMember();
  await settings(yes, { offers: true });
  await yes.client.patch('/api/auth/me').send({ language: 'ta' }).expect(200);
  outbox.length = 0;
  const offer = {
    texts: { en: { title: 'Goa weekend offer', body: 'Buses to Goa cost less this weekend.' }, ta: { title: 'கோவா சலுகை', body: 'இந்த வார இறுதியில் கோவா பேருந்துகள் குறைந்த விலையில்.' } },
  };
  await no.client.post('/api/admin/notifications/campaigns').send(offer).expect(403);
  await admin.client.post('/api/admin/notifications/campaigns').send({ texts: { en: { title: 'x' } } }).expect(400);
  await admin.client.post('/api/admin/notifications/campaigns').send(offer).expect(201);
  await settled();
  await runDueWork();
  assert.deepEqual(mails().map((m) => m.to), [yes.email]);
  assert.equal(mails()[0].subject, 'கோவா சலுகை');
  assert.ok(mails()[0].headers['List-Unsubscribe'].includes('/api/notifications/stop-offers?token='));
  assert.equal((await Campaign.findOne()).recipients, 1);
  assert.equal((await history(no)).total, 0);

  await request(app).post('/api/notifications/stop-offers').query({ token: `${yes.id}.wrong` }).expect(400);
  await request(app).post('/api/notifications/stop-offers').query({ token: stopOffersToken(yes.id) }).expect(200);
  assert.equal((await User.findById(yes.id)).notify.offers, false);
});

test('every language has every text with the same facts, and old messages follow a change', async () => {
  const facts = (text) => (text.match(/\{\w+\}/g) || []).sort();
  for (const code of LANGUAGE_CODES) {
    assert.deepEqual(Object.keys(TEXTS[code]).sort(), Object.keys(TEXTS.en).sort());
    for (const part of ['email', 'code']) {
      assert.deepEqual(Object.keys(TEXTS[code][part]).sort(), Object.keys(TEXTS.en[part]).sort());
    }
    for (const type of Object.keys(TEXTS.en).filter((t) => !['email', 'code'].includes(t))) {
      TEXTS[code][type].forEach((text, i) => assert.deepEqual(facts(text), facts(TEXTS.en[type][i]), `${code} ${type}`));
    }
  }
  const member = await newMember();
  await buyTicket(member);
  assert.match((await history(member)).items[0].title, /Booking confirmed/);
  await member.client.patch('/api/auth/me').send({ language: 'hi' }).expect(200);
  assert.match((await history(member)).items[0].title, /बुकिंग पक्की/);
});

test('people see and change only their own notifications, and the timer needs its secret', async () => {
  const member = await newMember();
  const stranger = await newMember();
  await member.client.post('/api/notifications/test').expect(201);
  await settled();
  const { items } = await history(member);
  await stranger.client.post('/api/notifications/read').send({ id: items[0].id }).expect(200);
  assert.equal((await history(member)).unread, 1);
  assert.equal((await history(stranger)).total, 0);
  await request(app).get('/api/notifications').expect(401);
  await request(app).get('/api/cron/notifications').expect(401);
  await request(app).get('/api/cron/notifications').set('Authorization', 'Bearer ').expect(401);
  await member.client.get('/api/admin/notifications').expect(403);
  const { body } = await admin.client.get('/api/admin/notifications').expect(200);
  assert.ok(body.totals.find((t) => t.channel === 'email').sent > 0);
});

test('the app starts and answers without the push library, and city names have every language', () => {
  const { execFileSync } = require('node:child_process');
  // Vercel cannot require() an ES module, so the library must not be needed for a login or a search.
  const script = "require('../api/index.js'); require('./src/services/push').loadLibrary().then((m) => process.exit(m.sendNotification ? 0 : 1))";
  execFileSync(process.execPath, ['--no-experimental-require-module', '-e', script], { cwd: `${__dirname}/..`, env: { ...process.env, NODE_ENV: 'test' } });

  const { CITIES, cityName } = require('../src/i18n/cities');
  for (const [name] of require('../scripts/seed-data').cities) {
    assert.deepEqual(Object.keys(CITIES[name]), LANGUAGE_CODES.filter((code) => code !== 'en'));
  }
  assert.equal(cityName('Chennai', 'ta'), 'சென்னை');
  assert.equal(cityName('New City', 'ta'), 'New City');
});
