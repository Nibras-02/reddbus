const express = require('express');
const User = require('../models/User');
const {
  Board, Comment, Like, Photo, Post, Report, Share, POST_KINDS, REPORT_REASONS,
} = require('../models/community');
const { City } = require('../models/transport');
const { requireUser, requireVerified, isModerator } = require('../middleware/auth');
const { writeLimiter, shareLimiter } = require('../middleware/limits');
const community = require('../services/community');
const check = require('../utils/validate');
const { fail, escapeRegex, paging } = require('../utils/http');

const router = express.Router();
const MAX_PHOTOS = 4;
const SHARE_CHANNELS = ['whatsapp', 'instagram', 'facebook', 'x', 'telegram', 'email', 'copy', 'device'];

/* Boards */

router.get('/boards', async (req, res) => {
  const [boards, counts] = await Promise.all([
    Board.find({ active: true }).sort('order name').lean(),
    Post.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$board', posts: { $sum: 1 }, replies: { $sum: '$commentCount' }, last: { $max: '$createdAt' } } },
    ]),
  ]);
  const byBoard = new Map(counts.map((c) => [String(c._id), c]));
  res.json(
    boards.map((b) => {
      const count = byBoard.get(String(b._id));
      return {
        slug: b.slug,
        name: b.name,
        description: b.description,
        category: b.category,
        posts: count?.posts || 0,
        replies: count?.replies || 0,
        lastPostAt: count?.last || null,
      };
    }),
  );
});

router.get('/highlights', async (req, res) => {
  const [trending, featured, contributors, posts, members] = await Promise.all([
    community.trendingPosts(4, { engagement: { $gt: 0 } }),
    Post.find({ status: 'published', featured: true }).sort('-updatedAt').limit(community.EDITOR_PICKS),
    community.topContributors(),
    Post.countDocuments({ status: 'published' }),
    User.countDocuments({ emailVerified: true }),
  ]);
  res.json({
    trending: await community.describePosts(trending, req.user),
    featured: await community.describePosts(featured, req.user),
    contributors,
    posts,
    members,
  });
});

/* Posts */

router.get('/posts', async (req, res) => {
  const { page, limit, skip } = paging(req.query, 10, 30);
  const filter = { status: 'published' };
  if (typeof req.query.board === 'string' && req.query.board) {
    const board = await Board.findOne({ slug: req.query.board, active: true });
    if (!board) fail(404, '{label} not found', { params: { label: 'Board' } });
    filter.board = board._id;
  }
  if (POST_KINDS.includes(req.query.kind)) filter.kind = req.query.kind;
  const { from, to } = req.query;
  if (typeof from === 'string' && typeof to === 'string' && from && to) {
    // Tips about the way back are useful too.
    filter.$or = [{ from, to }, { from: to, to: from }];
  }
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$and = [{ $or: [{ title: pattern }, { body: pattern }, { from: pattern }, { to: pattern }] }];
  }
  if (req.query.sort === 'unanswered') filter.commentCount = 0;

  let query;
  if (req.query.sort === 'trending') query = community.trendingPosts(limit, filter, skip);
  else {
    const sort = req.query.sort === 'popular' ? { engagement: -1, _id: -1 } : { createdAt: -1, _id: -1 };
    query = Post.find(filter).sort(sort).skip(skip).limit(limit);
  }
  const [posts, total] = await Promise.all([query, Post.countDocuments(filter)]);
  res.json({
    page,
    total,
    hasMore: skip + posts.length < total,
    items: await community.describePosts(posts, req.user),
  });
});

async function readPost(req, existing) {
  const body = req.body || {};
  const kind = check.oneOf(body.kind, POST_KINDS, 'Post type', 'kind');
  const title = check.text(body.title, 'Title', { min: 5, max: 120, field: 'title' });
  const text = check.text(body.body, 'Post', { min: kind === 'photo' ? 10 : 20, max: 5000, field: 'body' });
  const board = await Board.findOne({ slug: String(body.board || ''), active: true });
  if (!board) fail(400, 'Choose a board for your post', { field: 'board' });

  let from = check.text(body.from, 'From', { max: 60, optional: true, field: 'from' });
  let to = check.text(body.to, 'To', { max: 60, optional: true, field: 'to' });
  if (Boolean(from) !== Boolean(to)) fail(400, 'Choose both cities of the route, or leave both empty', { field: 'from' });
  if (from) {
    if (from === to) fail(400, 'From and To must be different cities', { field: 'to' });
    if ((await City.countDocuments({ name: { $in: [from, to] } })) !== 2) {
      fail(400, 'Choose cities from the list', { field: 'from' });
    }
  } else {
    from = '';
    to = '';
  }

  const photoIds = [...new Set((Array.isArray(body.photos) ? body.photos : []).map(String))];
  if (photoIds.length > MAX_PHOTOS) {
    fail(400, 'You can add up to {max} photos', { params: { max: MAX_PHOTOS }, field: 'photos' });
  }
  if (kind === 'photo' && !photoIds.length) fail(400, 'Add at least one photo', { field: 'photos' });
  photoIds.forEach((id) => check.id(id, 'Photo'));
  // Only the author's own uploads, and only ones not used by another post.
  const usable = await Photo.countDocuments({
    _id: { $in: photoIds },
    owner: existing ? existing.author : req.user._id,
    post: { $in: existing ? [null, existing._id] : [null] },
  });
  if (usable !== photoIds.length) {
    fail(400, 'A photo is no longer available. Please add it again.', { field: 'photos' });
  }
  return { kind, title, body: text, board: board._id, from, to, photos: photoIds };
}

router.post('/posts', writeLimiter, requireVerified, async (req, res) => {
  const values = await readPost(req);
  const reviewReason = community.autoReview(values.title, values.body);
  const post = await Post.create({
    ...values,
    author: req.user._id,
    status: reviewReason ? 'pending' : 'published',
    moderationReason: reviewReason,
  });
  await community.attachPhotos(post, values.photos);
  const [described] = await community.describePosts([post], req.user);
  res.status(201).json(described);
});

router.get('/posts/:id', async (req, res) => {
  const post = await community.findVisiblePost(check.id(req.params.id, 'Post'), req.user);
  const [described] = await community.describePosts([post], req.user);
  res.json({ ...described, comments: await community.commentTree(post._id, req.user) });
});

async function ownPost(req) {
  const post = await Post.findById(check.id(req.params.id, 'Post'));
  if (!post || post.status === 'deleted') fail(404, '{label} not found', { params: { label: 'Post' } });
  if (!post.author.equals(req.user._id)) fail(403, 'You can only change your own content');
  return post;
}

router.put('/posts/:id', writeLimiter, requireVerified, async (req, res) => {
  const post = await ownPost(req);
  if (['hidden', 'removed'].includes(post.status)) {
    fail(403, 'A moderator took this post down, so it cannot be edited');
  }
  const values = await readPost(req, post);
  const reviewReason = community.autoReview(values.title, values.body);
  // The credit belongs to the old photo, so it goes when the photos change.
  if (String(post.photos) !== String(values.photos)) post.photoCredit = undefined;
  Object.assign(post, values, { editedAt: new Date() });
  // An edit can send a post to review. It never releases one that is waiting.
  if (reviewReason) Object.assign(post, { status: 'pending', moderationReason: reviewReason });
  await post.save();
  await community.attachPhotos(post, values.photos);
  const [described] = await community.describePosts([post], req.user);
  res.json(described);
});

router.delete('/posts/:id', requireUser, async (req, res) => {
  const post = await ownPost(req);
  post.status = 'deleted';
  post.featured = false;
  post.photos = [];
  await post.save();
  await Photo.deleteMany({ post: post._id });
  await Report.updateMany(
    { targetType: 'post', target: post._id, status: 'open' },
    { $set: { status: 'dismissed' } },
  );
  res.json({ ok: true });
});

/* Comments */

async function commentablePost(id) {
  const post = await Post.findOne({ _id: check.id(id, 'Post'), status: 'published' });
  if (!post) fail(404, '{label} not found', { params: { label: 'Post' } });
  return post;
}

router.post('/posts/:id/comments', writeLimiter, requireVerified, async (req, res) => {
  const post = await commentablePost(req.params.id);
  const body = check.text(req.body?.body, 'Comment', { min: 2, max: 1000, field: 'body' });
  let parent = null;
  if (req.body?.parent) {
    parent = await Comment.findOne({
      _id: check.id(req.body.parent, 'Comment'), post: post._id, status: 'published',
    });
    if (!parent) fail(404, '{label} not found', { params: { label: 'Comment' } });
  }
  const reviewReason = community.autoReview(body);
  const comment = await Comment.create({
    post: post._id,
    author: req.user._id,
    // Answering a reply joins the same thread, so the tree stays one level deep.
    parent: parent ? parent.parent || parent._id : null,
    body,
    status: reviewReason ? 'pending' : 'published',
    moderationReason: reviewReason,
  });
  const counts = await community.refreshPost(post._id);
  res.status(201).json({
    id: String(comment._id),
    status: comment.status,
    commentCount: counts.commentCount,
    comments: await community.commentTree(post._id, req.user),
  });
});

async function ownComment(req) {
  const comment = await Comment.findById(check.id(req.params.id, 'Comment'));
  if (!comment || comment.status === 'deleted') fail(404, '{label} not found', { params: { label: 'Comment' } });
  if (!comment.author.equals(req.user._id)) fail(403, 'You can only change your own content');
  return comment;
}

router.put('/comments/:id', writeLimiter, requireVerified, async (req, res) => {
  const comment = await ownComment(req);
  if (['hidden', 'removed'].includes(comment.status)) {
    fail(403, 'A moderator took this comment down, so it cannot be edited');
  }
  comment.body = check.text(req.body?.body, 'Comment', { min: 2, max: 1000, field: 'body' });
  comment.editedAt = new Date();
  const reviewReason = community.autoReview(comment.body);
  if (reviewReason) Object.assign(comment, { status: 'pending', moderationReason: reviewReason });
  await comment.save();
  const counts = await community.refreshPost(comment.post);
  res.json({ status: comment.status, ...counts, comments: await community.commentTree(comment.post, req.user) });
});

router.delete('/comments/:id', requireUser, async (req, res) => {
  const comment = await ownComment(req);
  comment.status = 'deleted';
  await comment.save();
  await Report.updateMany(
    { targetType: 'comment', target: comment._id, status: 'open' },
    { $set: { status: 'dismissed' } },
  );
  const counts = await community.refreshPost(comment.post);
  res.json({ ...counts, comments: await community.commentTree(comment.post, req.user) });
});

/* Likes */

const TARGETS = { posts: ['post', Post, 'Post'], comments: ['comment', Comment, 'Comment'] };

async function findTarget(req) {
  const [targetType, Model, label] = TARGETS[req.params.type] || [];
  if (!Model) fail(404, 'This address does not exist');
  const item = await Model.findOne({ _id: check.id(req.params.id, label), status: 'published' });
  if (!item) fail(404, '{label} not found', { params: { label } });
  return { targetType, Model, item };
}

const recount = (targetType, id) =>
  targetType === 'post' ? community.refreshPost(id) : community.refreshComment(id);

router.put('/:type/:id/like', writeLimiter, requireUser, async (req, res) => {
  const { targetType, item } = await findTarget(req);
  if (item.author.equals(req.user._id)) fail(400, 'You cannot like your own content');
  await Like.create({
    user: req.user._id,
    targetType,
    target: item._id,
    post: targetType === 'post' ? item._id : item.post,
  }).catch((error) => {
    if (error.code !== 11000) throw error; // already liked, which is what was asked for
  });
  const { likeCount } = await recount(targetType, item._id);
  res.json({ liked: true, likeCount });
});

router.delete('/:type/:id/like', writeLimiter, requireUser, async (req, res) => {
  const { targetType, item } = await findTarget(req);
  await Like.deleteOne({ user: req.user._id, targetType, target: item._id });
  const { likeCount } = await recount(targetType, item._id);
  res.json({ liked: false, likeCount });
});

/* Reports */

router.post('/:type/:id/report', writeLimiter, requireUser, async (req, res) => {
  const { targetType, Model, item } = await findTarget(req);
  if (item.author.equals(req.user._id)) fail(400, 'You cannot report your own content');
  const reason = check.oneOf(req.body?.reason, REPORT_REASONS, 'Reason', 'reason');
  const details = check.text(req.body?.details, 'Details', {
    min: 5, max: 500, optional: reason !== 'other', field: 'details',
  });
  await Report.create({ reporter: req.user._id, targetType, target: item._id, reason, details }).catch((error) => {
    if (error.code === 11000) fail(409, 'You have already reported this');
    throw error;
  });
  const hidden = await community.hideIfReported(Model, item, targetType);
  res.status(201).json({ ok: true, hidden });
});

/* Shares */

router.post('/posts/:id/share', shareLimiter, async (req, res) => {
  const post = await commentablePost(req.params.id);
  const channel = check.oneOf(req.body?.channel, SHARE_CHANNELS, 'Channel');
  if (req.user && !post.author.equals(req.user._id)) {
    await Share.create({ user: req.user._id, post: post._id, channel }).catch((error) => {
      if (error.code !== 11000) throw error;
    });
  }
  const updated = await Post.findByIdAndUpdate(
    post._id, { $inc: { shareCount: 1 } }, { returnDocument: 'after', timestamps: false },
  );
  await community.refreshPost(post._id);
  res.json({ shareCount: updated.shareCount });
});

/** Counts people who came back to ReddBus through a shared link. */
router.post('/posts/:id/visit', shareLimiter, async (req, res) => {
  await Post.updateOne(
    { _id: check.id(req.params.id, 'Post'), status: 'published' },
    { $inc: { shareVisits: 1 } },
    { timestamps: false },
  );
  res.json({ ok: true });
});

/* Profiles */

router.get('/users/:id', async (req, res) => {
  const user = await User.findById(check.id(req.params.id, 'Member'));
  if (!user) fail(404, '{label} not found', { params: { label: 'Member' } });
  const [received, comments, likesGiven] = await Promise.all([
    Post.aggregate([
      { $match: { author: user._id, status: 'published' } },
      {
        $group: {
          _id: null,
          posts: { $sum: 1 },
          likes: { $sum: '$likeCount' },
          comments: { $sum: '$commentCount' },
          popular: { $sum: { $cond: [{ $gte: ['$engagement', community.POPULAR_AT] }, 1, 0] } },
        },
      },
    ]),
    Comment.countDocuments({ author: user._id, status: 'published' }),
    Like.countDocuments({ user: user._id }),
  ]);
  const totals = received[0] || { posts: 0, likes: 0, comments: 0, popular: 0 };
  const badges = [];
  if (totals.posts >= 1) badges.push('storyteller');
  if (totals.likes >= 10) badges.push('well-liked');
  if (comments >= 5) badges.push('helper');
  if (totals.popular >= 1) badges.push('popular');
  res.json({
    ...user.toPublic(),
    stats: { posts: totals.posts, comments, likesGiven, likesReceived: totals.likes },
    badges,
  });
});

/**
 * Everything a member did, newest first. `before` is the time of the last item
 * already on screen, which keeps the pages steady while new activity arrives.
 */
router.get('/users/:id/activity', async (req, res) => {
  const userId = check.id(req.params.id, 'Member');
  const { limit } = paging(req.query, 10, 30);
  const type = ['posts', 'comments', 'likes'].includes(req.query.type) ? req.query.type : 'all';
  const before = new Date(String(req.query.before || ''));
  const time = Number.isNaN(before.getTime()) ? {} : { createdAt: { $lt: before } };
  const seesAll = isModerator(req.user) || (req.user && String(req.user._id) === userId);
  const status = seesAll ? { status: { $ne: 'deleted' } } : { status: 'published' };
  const wants = (name) => type === 'all' || type === name;
  const newest = (query) => query.sort('-createdAt').limit(limit + 1);
  const postInfo = { path: 'post', select: 'title status author' };

  const [posts, comments, likes] = await Promise.all([
    wants('posts') ? newest(Post.find({ author: userId, ...status, ...time })) : [],
    wants('comments') ? newest(Comment.find({ author: userId, ...status, ...time })).populate(postInfo) : [],
    wants('likes')
      ? newest(Like.find({ user: userId, ...time })).populate({
          ...postInfo, populate: { path: 'author', select: 'name' },
        })
      : [],
  ]);
  const describedPosts = await community.describePosts([...posts], req.user);
  const merged = [
    ...describedPosts.map((post) => ({ type: 'post', at: post.createdAt, post })),
    ...comments.map((c) => ({
      type: 'comment',
      at: c.createdAt,
      shown: c.post && community.canSee(c.post, req.user),
      body: c.body,
      status: c.status,
      moderationReason: seesAll ? c.moderationReason : undefined,
      target: { id: String(c.post?._id), title: c.post?.title },
    })),
    ...likes.map((l) => ({
      type: 'like',
      at: l.createdAt,
      shown: l.post && community.canSee(l.post, req.user),
      liked: l.targetType,
      target: { id: String(l.post?._id), title: l.post?.title, author: l.post?.author?.name },
    })),
  ].sort((a, b) => b.at - a.at);
  const page = merged.slice(0, limit);
  res.json({
    hasMore: merged.length > limit,
    next: page.length ? page[page.length - 1].at : null,
    items: page.filter((item) => item.type === 'post' || item.shown).map(({ shown, ...item }) => item),
  });
});

module.exports = router;
