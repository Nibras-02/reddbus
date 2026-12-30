const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, startDb, stopDb, newMember, samplePost, JPEG } = require('./helpers');

before(startDb);
after(stopDb);

const publish = async (member, extra) =>
  (await member.client.post('/api/community/posts').send(samplePost(extra)).expect(201)).body;
const addPhoto = async (member) =>
  (await member.client.post('/api/photos').set('Content-Type', 'image/jpeg').send(JPEG).expect(201)).body.id;

test('only verified members can post, comment and upload', async () => {
  const verified = await newMember();
  const unverified = await newMember({ verified: false });
  const post = await publish(verified);

  await request(app).post('/api/community/posts').send(samplePost()).expect(401);
  const refused = await unverified.client.post('/api/community/posts').send(samplePost()).expect(403);
  assert.equal(refused.body.code, 'VERIFY_REQUIRED');
  await unverified.client.post(`/api/community/posts/${post.id}/comments`).send({ body: 'Hello there' }).expect(403);
  await unverified.client.post('/api/photos').set('Content-Type', 'image/jpeg').send(JPEG).expect(403);
  // Reading is open to everybody.
  await request(app).get(`/api/community/posts/${post.id}`).expect(200);
});

test('posts keep their type, route and photos, and show on the right board', async () => {
  const author = await newMember();
  const photo = await addPhoto(author);
  const post = await publish(author, { kind: 'photo', photos: [photo], from: 'Bengaluru', to: 'Chennai' });
  assert.deepEqual([post.kind, post.photos, post.from, post.board.slug], ['photo', [photo], 'Bengaluru', 'south-routes']);
  const image = await request(app).get(`/api/photos/${photo}`).expect(200);
  assert.equal(image.headers['content-type'], 'image/jpeg');
  const list = await request(app).get('/api/community/posts').query({ board: 'south-routes', kind: 'photo' }).expect(200);
  assert.equal(list.body.items[0].id, post.id);
  const back = await request(app).get('/api/community/posts').query({ from: 'Chennai', to: 'Bengaluru' }).expect(200);
  assert.equal(back.body.total, 1);
});

test('photos of other people and files that are not photos are refused', async () => {
  const owner = await newMember();
  const thief = await newMember();
  const photo = await addPhoto(owner);
  await request(app).get(`/api/photos/${photo}`).expect(404);
  await thief.client.post('/api/community/posts').send(samplePost({ photos: [photo] })).expect(400);
  await owner.client.post('/api/photos').set('Content-Type', 'image/png').send(Buffer.from('<script>alert(1)</script>')).expect(400);
  await owner.client.post('/api/community/posts').send(samplePost({ kind: 'photo' })).expect(400);
});

test('short titles, unknown boards and half routes are refused', async () => {
  const { client } = await newMember();
  for (const bad of [{ title: 'Hey' }, { body: 'Too short' }, { board: 'nope' }, { kind: 'advert' }, { from: 'Chennai' }]) {
    await client.post('/api/community/posts').send(samplePost(bad)).expect(400);
  }
});

test('a like counts once per person, can be taken back, and not on your own post', async () => {
  const author = await newMember();
  const fan = await newMember();
  const post = await publish(author);
  const like = () => fan.client.put(`/api/community/posts/${post.id}/like`);
  await Promise.all([like(), like(), like()]);
  let seen = await fan.client.get(`/api/community/posts/${post.id}`).expect(200);
  assert.deepEqual([seen.body.likeCount, seen.body.liked], [1, true]);
  await fan.client.delete(`/api/community/posts/${post.id}/like`).expect(200);
  seen = await fan.client.get(`/api/community/posts/${post.id}`);
  assert.deepEqual([seen.body.likeCount, seen.body.liked], [0, false]);
  await author.client.put(`/api/community/posts/${post.id}/like`).expect(400);
  await request(app).put(`/api/community/posts/${post.id}/like`).expect(401);
});

test('comments, replies, comment likes, edits and deletes', async () => {
  const author = await newMember();
  const guest = await newMember();
  const post = await publish(author);
  const url = `/api/community/posts/${post.id}/comments`;
  const first = await guest.client.post(url).send({ body: 'Which bus was it?' }).expect(201);
  const reply = await author.client.post(url).send({ body: 'The 20:45 one.', parent: first.body.id }).expect(201);
  // A reply to a reply stays in the same thread.
  const third = await guest.client.post(url).send({ body: 'Thank you!', parent: reply.body.id }).expect(201);
  assert.equal(third.body.commentCount, 3);
  assert.equal(third.body.comments.length, 1);
  assert.equal(third.body.comments[0].replies.length, 2);

  const liked = await author.client.put(`/api/community/comments/${first.body.id}/like`).expect(200);
  assert.equal(liked.body.likeCount, 1);
  await author.client.put(`/api/community/comments/${first.body.id}`).send({ body: 'Changed by someone else' }).expect(403);
  await guest.client.put(`/api/community/comments/${first.body.id}`).send({ body: 'Which bus was that?' }).expect(200);

  const removed = await guest.client.delete(`/api/community/comments/${first.body.id}`).expect(200);
  assert.equal(removed.body.commentCount, 2);
  assert.equal(removed.body.comments[0].visible, false);
  assert.equal(removed.body.comments[0].body, '');
});

test('authors can edit and delete only their own posts', async () => {
  const author = await newMember();
  const other = await newMember();
  const photo = await addPhoto(author);
  const post = await publish(author, { photos: [photo] });
  await other.client.put(`/api/community/posts/${post.id}`).send(samplePost()).expect(403);
  await other.client.delete(`/api/community/posts/${post.id}`).expect(403);
  const edited = await author.client.put(`/api/community/posts/${post.id}`).send(samplePost({ title: 'A better title' })).expect(200);
  assert.equal(edited.body.title, 'A better title');
  assert.ok(edited.body.editedAt);
  await author.client.get(`/api/photos/${photo}`).expect(404);
  await author.client.delete(`/api/community/posts/${post.id}`).expect(200);
  await author.client.get(`/api/community/posts/${post.id}`).expect(404);
});

test('three reports hide a post, and a moderator can bring it back', async () => {
  const author = await newMember();
  const moderator = await newMember({ role: 'moderator' });
  const post = await publish(author, { title: 'Reported three times' });
  const reporters = await Promise.all([newMember(), newMember(), newMember()]);
  const report = (member) => member.client.post(`/api/community/posts/${post.id}/report`).send({ reason: 'spam' });

  await report(reporters[0]).expect(201);
  await report(reporters[0]).expect(409);
  await report(reporters[1]).expect(201);
  await request(app).get(`/api/community/posts/${post.id}`).expect(200);
  assert.equal((await report(reporters[2]).expect(201)).body.hidden, true);
  await request(app).get(`/api/community/posts/${post.id}`).expect(404);
  const own = await author.client.get(`/api/community/posts/${post.id}`).expect(200);
  assert.equal(own.body.status, 'hidden');

  await author.client.get('/api/moderation/queue').expect(403);
  const queue = await moderator.client.get('/api/moderation/queue').expect(200);
  assert.equal(queue.body.find((q) => q.id === post.id).reports.length, 3);
  await moderator.client.post(`/api/moderation/posts/${post.id}/action`).send({ action: 'approve' }).expect(200);
  await request(app).get(`/api/community/posts/${post.id}`).expect(200);
  assert.equal((await moderator.client.get('/api/moderation/queue')).body.some((q) => q.id === post.id), false);
});

test('a removed post disappears with its photo, and the author sees the reason', async () => {
  const author = await newMember();
  const moderator = await newMember({ role: 'moderator' });
  const photo = await addPhoto(author);
  const post = await publish(author, { photos: [photo] });
  await moderator.client.post(`/api/moderation/posts/${post.id}/action`).send({ action: 'remove' }).expect(400);
  await moderator.client.post(`/api/moderation/posts/${post.id}/action`).send({ action: 'remove', reason: 'Copied from a website' }).expect(200);
  await request(app).get(`/api/community/posts/${post.id}`).expect(404);
  await request(app).get(`/api/photos/${photo}`).expect(404);
  const own = await author.client.get(`/api/community/posts/${post.id}`).expect(200);
  assert.equal(own.body.moderationReason, 'Copied from a website');
  await author.client.put(`/api/community/posts/${post.id}`).send(samplePost()).expect(403);
  const log = await moderator.client.get('/api/moderation/log').expect(200);
  assert.equal(log.body.items[0].action, 'remove');
});

test('the filter holds bad words for review and lets normal words through', async () => {
  const author = await newMember();
  const held = await publish(author, { body: 'Win free money at this casino, all travellers welcome.' });
  assert.equal(held.status, 'pending');
  await request(app).get(`/api/community/posts/${held.id}`).expect(404);
  const fine = await publish(author, { title: 'Class trip to Scunthorpe', body: 'A classic bus journey with my classmates.' });
  assert.equal(fine.status, 'published');
  // Editing must not release a post that is waiting for review.
  const edited = await author.client.put(`/api/community/posts/${held.id}`).send(samplePost()).expect(200);
  assert.equal(edited.body.status, 'pending');
});

test('a suspended member cannot post until the pause is lifted', async () => {
  const member = await newMember();
  const moderator = await newMember({ role: 'moderator' });
  await moderator.client.post(`/api/moderation/users/${member.id}/suspend`).send({ days: 7, reason: 'Repeated spam' }).expect(200);
  const refused = await member.client.post('/api/community/posts').send(samplePost()).expect(403);
  assert.equal(refused.body.code, 'SUSPENDED');
  await moderator.client.post(`/api/moderation/users/${member.id}/suspend`).send({ days: 0 }).expect(200);
  await publish(member);
});

test('shared links carry a preview and lead back to the post', async () => {
  const author = await newMember();
  const fan = await newMember();
  const post = await publish(author, { title: 'Quotes " and <b>tags</b>' });
  const share = () => fan.client.post(`/api/community/posts/${post.id}/share`).send({ channel: 'whatsapp' });
  assert.equal((await share().expect(200)).body.shareCount, 1);
  await share();
  const page = await request(app).get(`/s/${post.id}?via=whatsapp`).expect(200);
  assert.match(page.text, /og:title" content="Quotes &quot; and &lt;b&gt;tags&lt;\/b&gt;"/);
  assert.match(page.text, new RegExp(`/community/post/${post.id}\\?ref=share&amp;via=whatsapp`));
  await request(app).post(`/api/community/posts/${post.id}/visit`).expect(200);
  const own = await author.client.get(`/api/community/posts/${post.id}`);
  assert.equal(own.body.shareVisits, 1);
  await request(app).get('/s/not-an-id').expect(404);
});

test('busy posts are marked popular, trend, and lift their author', async () => {
  const author = await newMember({ name: 'Star Writer' });
  const fans = await Promise.all([newMember(), newMember(), newMember(), newMember()]);
  const post = await publish(author, { title: 'The post everybody loves' });
  for (const fan of fans) {
    await fan.client.put(`/api/community/posts/${post.id}/like`).expect(200);
    await fan.client.post(`/api/community/posts/${post.id}/comments`).send({ body: 'Lovely story' }).expect(201);
  }
  const { body } = await request(app).get('/api/community/highlights').expect(200);
  assert.equal(body.trending[0].id, post.id);
  assert.equal(body.trending[0].popular, true);
  assert.equal(body.contributors[0].author.name, 'Star Writer');
  const sorted = await request(app).get('/api/community/posts').query({ sort: 'trending' }).expect(200);
  assert.equal(sorted.body.items[0].id, post.id);
});

test('a profile shows posts, comments and likes, but not hidden ones or the email', async () => {
  const member = await newMember();
  const other = await newMember();
  const mine = await publish(member, { title: 'My visible story' });
  const held = await publish(member, { title: 'Held by the filter', body: 'Please visit my casino before the bus leaves.' });
  const theirs = await publish(other, { title: 'Somebody else wrote this' });
  await member.client.post(`/api/community/posts/${theirs.id}/comments`).send({ body: 'Nice one' }).expect(201);
  await member.client.put(`/api/community/posts/${theirs.id}/like`).expect(200);

  const profile = await request(app).get(`/api/community/users/${member.id}`).expect(200);
  assert.deepEqual(profile.body.stats, { posts: 1, comments: 1, likesGiven: 1, likesReceived: 0 });
  assert.equal(profile.body.email, undefined);

  const activity = await request(app).get(`/api/community/users/${member.id}/activity`).expect(200);
  assert.deepEqual(activity.body.items.map((i) => i.type), ['like', 'comment', 'post']);
  assert.equal(activity.body.items[2].post.id, mine.id);
  const own = await member.client.get(`/api/community/users/${member.id}/activity?type=posts`).expect(200);
  assert.deepEqual(own.body.items.map((i) => i.post.id), [held.id, mine.id]);
});

test('admin manages boards, and moderators cannot', async () => {
  const admin = await newMember({ role: 'admin' });
  const moderator = await newMember({ role: 'moderator' });
  const board = { name: 'Monsoon travel', category: 'advice', description: 'Rain tips' };
  await moderator.client.post('/api/admin/boards').send(board).expect(403);
  const created = await admin.client.post('/api/admin/boards').send(board).expect(201);
  await admin.client.post('/api/admin/boards').send(board).expect(409);
  await admin.client.patch(`/api/admin/boards/${created.body._id}`).send({ active: false }).expect(200);
  const list = await request(app).get('/api/community/boards').expect(200);
  assert.equal(list.body.some((b) => b.slug === 'monsoon-travel'), false);
});
