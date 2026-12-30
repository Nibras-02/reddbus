const { Schema, model } = require('mongoose');

const { ObjectId } = Schema.Types;

const BOARD_CATEGORIES = ['routes', 'destinations', 'advice'];
const POST_KINDS = ['story', 'tip', 'photo', 'question'];
const REPORT_REASONS = ['spam', 'abuse', 'inappropriate', 'misleading', 'privacy', 'other'];
/**
 * published: everyone sees it
 * pending:   the automatic filter held it for a moderator
 * hidden:    several reports, or a moderator, took it down for now
 * removed:   a moderator removed it for good
 * deleted:   the author deleted it
 */
const CONTENT_STATUS = ['published', 'pending', 'hidden', 'removed', 'deleted'];

const moderationFields = {
  status: { type: String, enum: CONTENT_STATUS, default: 'published' },
  moderationReason: { type: String, default: '' },
};

const boardSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, enum: BOARD_CATEGORIES, required: true },
    order: { type: Number, default: 100 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const postSchema = new Schema(
  {
    author: { type: ObjectId, ref: 'User', required: true },
    board: { type: ObjectId, ref: 'Board', required: true },
    kind: { type: String, enum: POST_KINDS, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    photos: [{ type: ObjectId, ref: 'Photo' }],
    /** Only for sample posts, whose photos come from Wikimedia Commons. */
    photoCredit: { author: String, license: String, licenseUrl: String, source: String },
    from: { type: String, default: '' },
    to: { type: String, default: '' },
    ...moderationFields,
    featured: { type: Boolean, default: false },
    likeCount: { type: Number, default: 0 },
    commentCount: { type: Number, default: 0 },
    shareCount: { type: Number, default: 0 },
    shareVisits: { type: Number, default: 0 },
    engagement: { type: Number, default: 0 },
    editedAt: Date,
  },
  { timestamps: true },
);
postSchema.index({ status: 1, createdAt: -1 });
postSchema.index({ status: 1, engagement: -1 });
postSchema.index({ board: 1, status: 1, createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });

const commentSchema = new Schema(
  {
    post: { type: ObjectId, ref: 'Post', required: true },
    author: { type: ObjectId, ref: 'User', required: true },
    parent: { type: ObjectId, ref: 'Comment', default: null },
    body: { type: String, required: true },
    ...moderationFields,
    likeCount: { type: Number, default: 0 },
    editedAt: Date,
  },
  { timestamps: true },
);
commentSchema.index({ post: 1, createdAt: 1 });
commentSchema.index({ author: 1, createdAt: -1 });

const likeSchema = new Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment'], required: true },
    target: { type: ObjectId, required: true },
    post: { type: ObjectId, ref: 'Post', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
likeSchema.index({ user: 1, targetType: 1, target: 1 }, { unique: true });
likeSchema.index({ targetType: 1, target: 1 });
likeSchema.index({ user: 1, createdAt: -1 });

const shareSchema = new Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    post: { type: ObjectId, ref: 'Post', required: true },
    channel: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
// One person counts once per post, so repeated clicks cannot push a post up.
shareSchema.index({ post: 1, user: 1 }, { unique: true });

const reportSchema = new Schema(
  {
    reporter: { type: ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment'], required: true },
    target: { type: ObjectId, required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, default: '' },
    status: { type: String, enum: ['open', 'upheld', 'dismissed'], default: 'open' },
  },
  { timestamps: true },
);
reportSchema.index({ reporter: 1, targetType: 1, target: 1 }, { unique: true });
reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ target: 1 });

/**
 * Photos live in MongoDB because Vercel has no permanent disk. The browser
 * shrinks each one first, so they are small.
 */
const photoSchema = new Schema(
  {
    owner: { type: ObjectId, ref: 'User', required: true },
    post: { type: ObjectId, ref: 'Post', default: null, index: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
    // Uploads that never end up in a post are deleted after this time.
    expiresAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
photoSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const moderationLogSchema = new Schema(
  {
    moderator: { type: ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    target: { type: ObjectId, required: true },
    label: { type: String, default: '' },
    reason: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
moderationLogSchema.index({ createdAt: -1 });

module.exports = {
  BOARD_CATEGORIES,
  POST_KINDS,
  REPORT_REASONS,
  Board: model('Board', boardSchema),
  Post: model('Post', postSchema),
  Comment: model('Comment', commentSchema),
  Like: model('Like', likeSchema),
  Share: model('Share', shareSchema),
  Report: model('Report', reportSchema),
  Photo: model('Photo', photoSchema),
  ModerationLog: model('ModerationLog', moderationLogSchema),
};
