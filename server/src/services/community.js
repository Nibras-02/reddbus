const { Board, Comment, Like, Photo, Post, Report, Share } = require('../models/community');
const User = require('../models/User');
const { isModerator } = require('../middleware/auth');
const { fail } = require('../utils/http');
const { DAY, HOUR } = require('../utils/time');

/** Points for one like, comment and share. A post with POPULAR_AT points gets the badge. */
const WEIGHT = { like: 1, comment: 2, share: 3 };
const POPULAR_AT = 10;
const REPORTS_TO_HIDE = 3;
const EDITOR_PICKS = 3;

const AUTHOR_FIELDS = 'name role emailVerified homeCity bio createdAt';

/* Automatic check */

// Kept short on purpose. A match does not delete anything, it asks a moderator to look.
const BLOCKED_WORDS = [
  'fuck', 'fucking', 'shit', 'bitch', 'bastard', 'asshole', 'slut', 'whore', 'porn',
  'chutiya', 'madarchod', 'bhenchod', 'gandu', 'randi',
  'casino', 'betting tips', 'free money', 'earn from home', 'loan approved',
];
const blockedPattern = new RegExp(`(^|[^a-z])(${BLOCKED_WORDS.join('|')})(?=$|[^a-z])`, 'i');

/** Returns why the text needs a moderator first, or an empty string when it is fine. */
function autoReview(...parts) {
  const text = parts.join('\n');
  if (blockedPattern.test(text)) return 'The automatic filter found a word that is not allowed';
  if ((text.match(/https?:\/\/|www\./gi) || []).length > 2) return 'The text has too many links';
  return '';
}

/* Counters */

/**
 * Recounts from the real records instead of adding and subtracting, so the
 * numbers stay right even when two people press Like together.
 */
async function refreshPost(postId) {
  const [likeCount, commentCount, shares] = await Promise.all([
    Like.countDocuments({ targetType: 'post', target: postId }),
    Comment.countDocuments({ post: postId, status: 'published' }),
    Share.countDocuments({ post: postId }),
  ]);
  const engagement = likeCount * WEIGHT.like + commentCount * WEIGHT.comment + shares * WEIGHT.share;
  await Post.updateOne(
    { _id: postId },
    { $set: { likeCount, commentCount, engagement } },
    { timestamps: false },
  );
  return { likeCount, commentCount };
}

async function refreshComment(commentId) {
  const likeCount = await Like.countDocuments({ targetType: 'comment', target: commentId });
  await Comment.updateOne({ _id: commentId }, { $set: { likeCount } }, { timestamps: false });
  return { likeCount };
}

/* What the website receives */

const describeAuthor = (user) =>
  user
    ? {
        id: String(user._id),
        name: user.name,
        role: user.role,
        verified: user.emailVerified,
        homeCity: user.homeCity,
      }
    : { id: '', name: 'Former member', role: 'user', verified: false, homeCity: '' };

function describePost(post, viewer, liked) {
  const mine = Boolean(viewer && post.author && viewer._id.equals(post.author._id));
  const privileged = mine || isModerator(viewer);
  return {
    id: String(post._id),
    kind: post.kind,
    title: post.title,
    body: post.body,
    photos: post.photos.map(String),
    photoCredit: post.photoCredit?.author ? post.photoCredit : undefined,
    from: post.from,
    to: post.to,
    board: post.board && { slug: post.board.slug, name: post.board.name, category: post.board.category },
    author: describeAuthor(post.author),
    likeCount: post.likeCount,
    commentCount: post.commentCount,
    shareCount: post.shareCount,
    popular: post.engagement >= POPULAR_AT,
    featured: post.featured,
    liked,
    mine,
    status: post.status,
    moderationReason: privileged ? post.moderationReason : undefined,
    shareVisits: privileged ? post.shareVisits : undefined,
    createdAt: post.createdAt,
    editedAt: post.editedAt,
  };
}

/** Which of these posts or comments the viewer has liked. */
async function likedSet(viewer, targetType, ids) {
  if (!viewer || !ids.length) return new Set();
  const likes = await Like.find({ user: viewer._id, targetType, target: { $in: ids } }).select('target');
  return new Set(likes.map((like) => String(like.target)));
}

async function describePosts(posts, viewer) {
  await Post.populate(posts, [
    { path: 'author', model: User, select: AUTHOR_FIELDS },
    { path: 'board', model: Board, select: 'slug name category' },
  ]);
  const liked = await likedSet(viewer, 'post', posts.map((p) => p._id));
  return posts.map((post) => describePost(post, viewer, liked.has(String(post._id))));
}

/** Authors see their own hidden posts, moderators see all. Deleted ones are gone. */
function canSee(item, viewer) {
  if (item.status === 'published') return true;
  if (item.status === 'deleted') return false;
  const authorId = item.author?._id || item.author;
  return isModerator(viewer) || Boolean(viewer && viewer._id.equals(authorId));
}

async function findVisiblePost(id, viewer) {
  const post = await Post.findById(id);
  if (!post || !canSee(post, viewer)) fail(404, '{label} not found', { params: { label: 'Post' } });
  return post;
}

/** Comments as a tree with one level of replies. */
async function commentTree(postId, viewer) {
  const comments = await Comment.find({ post: postId })
    .sort('createdAt')
    .populate({ path: 'author', select: AUTHOR_FIELDS });
  const liked = await likedSet(viewer, 'comment', comments.map((c) => c._id));
  const describe = (comment) => {
    const visible = canSee(comment, viewer);
    return {
      id: String(comment._id),
      visible,
      status: comment.status,
      body: visible ? comment.body : '',
      author: visible ? describeAuthor(comment.author) : null,
      likeCount: visible ? comment.likeCount : 0,
      liked: liked.has(String(comment._id)),
      mine: Boolean(viewer && comment.author && viewer._id.equals(comment.author._id)),
      createdAt: comment.createdAt,
      editedAt: comment.editedAt,
      replies: [],
    };
  };
  const roots = new Map();
  for (const comment of comments.filter((c) => !c.parent)) roots.set(String(comment._id), describe(comment));
  for (const comment of comments.filter((c) => c.parent)) {
    const reply = describe(comment);
    if (reply.visible) roots.get(String(comment.parent))?.replies.push(reply);
  }
  // A removed comment stays as a grey line only while it still has replies.
  return [...roots.values()].filter((c) => c.visible || c.replies.length);
}

/* Highlights */

/**
 * Trending favours fresh posts: points are divided by the age of the post, so
 * yesterday's busy post beats last month's.
 */
async function trendingPosts(limit, filter = {}, skip = 0) {
  return Post.aggregate([
    { $match: { status: 'published', ...filter } },
    {
      $addFields: {
        heat: {
          $divide: [
            { $add: ['$engagement', 0.5] },
            { $pow: [{ $add: [{ $divide: [{ $subtract: ['$$NOW', '$createdAt'] }, HOUR] }, 12] }, 0.8] },
          ],
        },
      },
    },
    { $sort: { heat: -1, _id: -1 } },
    { $skip: skip },
    { $limit: limit },
  ]);
}

/** Members whose recent posts got the most reactions from others. */
async function topContributors(limit = 5) {
  const rows = await Post.aggregate([
    { $match: { status: 'published', createdAt: { $gt: new Date(Date.now() - 30 * DAY) } } },
    { $group: { _id: '$author', posts: { $sum: 1 }, points: { $sum: '$engagement' } } },
    { $match: { points: { $gt: 0 } } },
    { $sort: { points: -1, posts: -1, _id: 1 } },
    { $limit: limit },
  ]);
  const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select(AUTHOR_FIELDS);
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return rows
    .filter((r) => byId.has(String(r._id)))
    .map((r) => ({ author: describeAuthor(byId.get(String(r._id))), posts: r.posts, points: r.points }));
}

/* Reports */

/** Hides content once enough different people have reported it. */
async function hideIfReported(Model, item, targetType) {
  const open = await Report.countDocuments({ targetType, target: item._id, status: 'open' });
  if (open < REPORTS_TO_HIDE) return false;
  const changed = await Model.updateOne(
    { _id: item._id, status: 'published' },
    { $set: { status: 'hidden', moderationReason: 'Hidden after several reports, waiting for a moderator' } },
  );
  if (changed.modifiedCount && targetType === 'comment') await refreshPost(item.post);
  return changed.modifiedCount === 1;
}

/** Links uploaded photos to a post and frees the ones that were taken out. */
async function attachPhotos(post, photoIds) {
  await Photo.updateMany(
    { _id: { $in: photoIds }, owner: post.author },
    { $set: { post: post._id, expiresAt: null } },
  );
  await Photo.deleteMany({ post: post._id, _id: { $nin: photoIds } });
}

module.exports = {
  POPULAR_AT,
  REPORTS_TO_HIDE,
  EDITOR_PICKS,
  AUTHOR_FIELDS,
  autoReview,
  refreshPost,
  refreshComment,
  describeAuthor,
  describePosts,
  canSee,
  findVisiblePost,
  commentTree,
  trendingPosts,
  topContributors,
  hideIfReported,
  attachPhotos,
};
