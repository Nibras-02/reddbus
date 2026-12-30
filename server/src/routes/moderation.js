const express = require('express');
const User = require('../models/User');
const { Comment, ModerationLog, Post, Report } = require('../models/community');
const { requireModerator } = require('../middleware/auth');
const community = require('../services/community');
const check = require('../utils/validate');
const { fail, paging } = require('../utils/http');
const { DAY } = require('../utils/time');

const router = express.Router();
router.use(requireModerator);

const TYPES = { posts: ['post', Post], comments: ['comment', Comment] };

const log = (req, action, targetType, target, label, reason = '') =>
  ModerationLog.create({ moderator: req.user._id, action, targetType, target, label, reason });

/** Everything that waits for a decision: reported, hidden, or held by the filter. */
router.get('/queue', async (req, res) => {
  const reports = await Report.find({ status: 'open' }).sort('createdAt').populate('reporter', 'name');
  const reportsFor = new Map();
  for (const report of reports) {
    const key = String(report.target);
    if (!reportsFor.has(key)) reportsFor.set(key, []);
    reportsFor.get(key).push({
      reason: report.reason,
      details: report.details,
      by: report.reporter?.name || '',
      at: report.createdAt,
    });
  }
  const load = (Model, targetType) =>
    Model.find({
      $or: [
        { status: { $in: ['pending', 'hidden'] } },
        {
          status: 'published',
          _id: { $in: reports.filter((r) => r.targetType === targetType).map((r) => r.target) },
        },
      ],
    })
      .limit(100)
      .populate('author', community.AUTHOR_FIELDS);
  const [posts, comments] = await Promise.all([
    load(Post, 'post'),
    load(Comment, 'comment').populate('post', 'title'),
  ]);
  const describe = (targetType) => (item) => ({
    type: targetType,
    id: String(item._id),
    postId: String(targetType === 'post' ? item._id : item.post?._id),
    title: targetType === 'post' ? item.title : item.post?.title,
    body: item.body,
    photos: (item.photos || []).map(String),
    status: item.status,
    note: item.moderationReason,
    author: community.describeAuthor(item.author),
    createdAt: item.createdAt,
    reports: reportsFor.get(String(item._id)) || [],
  });
  const queue = [...posts.map(describe('post')), ...comments.map(describe('comment'))];
  queue.sort((a, b) => b.reports.length - a.reports.length || a.createdAt - b.createdAt);
  res.json(queue);
});

/** Content that was removed, so a mistake can be undone. */
router.get('/removed', async (req, res) => {
  const [posts, comments] = await Promise.all(
    [Post, Comment].map((Model) =>
      Model.find({ status: 'removed' }).sort('-updatedAt').limit(50).populate('author', community.AUTHOR_FIELDS),
    ),
  );
  const describe = (type) => (item) => ({
    type,
    id: String(item._id),
    title: item.title || '',
    body: item.body,
    note: item.moderationReason,
    author: community.describeAuthor(item.author),
    updatedAt: item.updatedAt,
  });
  res.json(
    [...posts.map(describe('post')), ...comments.map(describe('comment'))].sort((a, b) => b.updatedAt - a.updatedAt),
  );
});

const ACTIONS = {
  approve: { status: 'published', reports: 'dismissed' },
  hide: { status: 'hidden' },
  remove: { status: 'removed', reports: 'upheld' },
};

router.post('/:type/:id/action', async (req, res) => {
  const [targetType, Model] = TYPES[req.params.type] || [];
  if (!Model) fail(404, 'This address does not exist');
  const name = check.oneOf(req.body?.action, Object.keys(ACTIONS), 'Action', 'action');
  const reason = check.text(req.body?.reason, 'Reason', {
    min: 5, max: 300, optional: name === 'approve', field: 'reason',
  });
  const item = await Model.findById(check.id(req.params.id, 'Item'));
  if (!item || item.status === 'deleted') fail(404, '{label} not found', { params: { label: 'Item' } });

  const action = ACTIONS[name];
  item.status = action.status;
  item.moderationReason = name === 'approve' ? '' : reason;
  if (targetType === 'post' && name !== 'approve') item.featured = false;
  await item.save();
  if (action.reports) {
    await Report.updateMany(
      { targetType, target: item._id, status: 'open' },
      { $set: { status: action.reports } },
    );
  }
  if (targetType === 'comment') await community.refreshPost(item.post);
  await log(req, name, targetType, item._id, (item.title || item.body).slice(0, 80), reason);
  res.json({ ok: true, status: item.status });
});

router.post('/posts/:id/feature', async (req, res) => {
  const featured = Boolean(req.body?.featured);
  const post = await Post.findOneAndUpdate(
    { _id: check.id(req.params.id, 'Post'), status: 'published' },
    { $set: { featured } },
    { returnDocument: 'after' },
  );
  if (!post) fail(404, '{label} not found', { params: { label: 'Post' } });
  await log(req, featured ? 'feature' : 'unfeature', 'post', post._id, post.title);
  res.json({ featured });
});

/** Pauses posting for some days. Zero days lifts the pause. */
router.post('/users/:id/suspend', async (req, res) => {
  const user = await User.findById(check.id(req.params.id, 'Member'));
  if (!user) fail(404, '{label} not found', { params: { label: 'Member' } });
  if (user.role !== 'user') fail(403, 'Moderators and admins cannot be suspended');
  const days = check.integer(req.body?.days, 'Days', { min: 0, max: 365, field: 'days' });
  const reason = check.text(req.body?.reason, 'Reason', { min: 5, max: 300, optional: !days, field: 'reason' });
  user.suspendedUntil = days ? new Date(Date.now() + days * DAY) : null;
  user.suspendReason = days ? reason : '';
  await user.save();
  await log(req, days ? 'suspend' : 'unsuspend', 'user', user._id, user.name, reason);
  res.json({ suspendedUntil: user.suspendedUntil });
});

router.get('/users/:id', async (req, res) => {
  const user = await User.findById(check.id(req.params.id, 'Member'));
  if (!user) fail(404, '{label} not found', { params: { label: 'Member' } });
  res.json({ suspendedUntil: user.isSuspended() ? user.suspendedUntil : null, reason: user.suspendReason });
});

router.get('/log', async (req, res) => {
  const { limit, skip, page } = paging(req.query, 30);
  const [items, total] = await Promise.all([
    ModerationLog.find().sort('-createdAt').skip(skip).limit(limit).populate('moderator', 'name'),
    ModerationLog.countDocuments(),
  ]);
  res.json({
    page,
    hasMore: skip + items.length < total,
    items: items.map((l) => ({
      id: String(l._id),
      action: l.action,
      targetType: l.targetType,
      target: String(l.target),
      label: l.label,
      reason: l.reason,
      moderator: l.moderator?.name || '',
      at: l.createdAt,
    })),
  });
});

module.exports = router;
