const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, outbox, startDb, stopDb, newMember, PASSWORD } = require('./helpers');

before(startDb);
after(stopDb);

test('a new account starts unverified and becomes verified with the emailed code', async () => {
  const { client, email } = await newMember({ verified: false });
  let me = await client.get('/api/auth/me');
  assert.equal(me.body.user.verified, false);
  const { code } = outbox.findLast((m) => m.to === email);
  await client.post('/api/auth/verify-email').send({ code }).expect(200);
  me = await client.get('/api/auth/me');
  assert.equal(me.body.user.verified, true);
});

test('a code stops working after five wrong attempts', async () => {
  const { client, email } = await newMember({ verified: false });
  const { code } = outbox.findLast((m) => m.to === email);
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i += 1) {
    await client.post('/api/auth/verify-email').send({ code: wrong }).expect(400);
  }
  await client.post('/api/auth/verify-email').send({ code }).expect(400);
});

test('a second code cannot be requested within a minute', async () => {
  const { client } = await newMember({ verified: false });
  await client.post('/api/auth/resend-code').expect(429);
});

test('login checks the password and hides which part was wrong', async () => {
  const { email } = await newMember();
  const bad = await request(app).post('/api/auth/login').send({ email, password: 'Wrong1234' }).expect(401);
  const unknown = await request(app).post('/api/auth/login').send({ email: 'x@y.example', password: 'Wrong1234' }).expect(401);
  assert.equal(bad.body.message, unknown.body.message);
  await request(app).post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
});

test('objects in the login body cannot trick the database query', async () => {
  await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } }).expect(400);
});

test('a password reset signs out other devices', async () => {
  const { client, email } = await newMember();
  await request(app).post('/api/auth/forgot-password').send({ email }).expect(200);
  const { code } = outbox.findLast((m) => m.to === email && m.purpose === 'reset');
  await request(app).post('/api/auth/reset-password').send({ email, code, password: 'Changed123' }).expect(200);
  assert.equal((await client.get('/api/auth/me')).body.user, null);
  await request(app).post('/api/auth/login').send({ email, password: 'Changed123' }).expect(200);
});

test('weak passwords and repeated emails are refused', async () => {
  const { email } = await newMember();
  await request(app).post('/api/auth/register').send({ name: 'Ann', email: 'a@b.example', password: 'short' }).expect(400);
  await request(app).post('/api/auth/register').send({ name: 'Ann', email: email.toUpperCase(), password: PASSWORD }).expect(409);
});

test('the chosen language is kept in the account and used for its emails', async () => {
  const early = await newMember();
  assert.equal((await early.client.get('/api/auth/me')).body.user.language, null); // nothing chosen yet

  const client = request.agent(app);
  const email = 'tamil@reddbus.example';
  const made = await client.post('/api/auth/register').send({ name: 'Kavya', email, password: PASSWORD, language: 'ta' }).expect(201);
  assert.equal(made.body.user.language, 'ta');
  assert.match(outbox.findLast((m) => m.to === email).subject, /[\u0b80-\u0bff]/);

  await client.patch('/api/auth/me').send({ language: 'ml' }).expect(200);
  await client.patch('/api/auth/me').send({ language: 'xx' }).expect(400);
  // Another device gets it at login, and an open page with its next check for notifications.
  const phone = request.agent(app);
  assert.equal((await phone.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200)).body.user.language, 'ml');
  await client.patch('/api/auth/me').send({ language: 'en' }).expect(200);
  assert.equal((await phone.get('/api/notifications/unread').expect(200)).body.language, 'en');
});
