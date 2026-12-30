const { Schema, model } = require('mongoose');

const { ObjectId, Mixed } = Schema.Types;

/** What a message is about. People switch email and push on or off for each. */
const TOPICS = ['booking', 'cancellation', 'schedule', 'reminder', 'offer'];
const CHANNELS = ['email', 'push'];
const TYPES = {
  booking_confirmed: 'booking',
  booking_cancelled: 'cancellation',
  trip_cancelled: 'cancellation',
  trip_delayed: 'schedule',
  trip_on_time: 'schedule',
  trip_reminder: 'reminder',
  offer: 'offer',
  test: 'test',
};

/** The in-app history. Only the facts are stored; the sentence is made in the reader's language. */
const notificationSchema = new Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: Object.keys(TYPES), required: true },
    params: { type: Mixed, default: {} },
    link: { type: String, default: '/' },
    campaign: { type: ObjectId, ref: 'Campaign' },
    // Makes sure that the same event never creates two notifications.
    key: String,
    readAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false },
);
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1 });
notificationSchema.index({ key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } });
notificationSchema.index({ campaign: 1 }, { sparse: true });

/**
 * One email or push message.
 * queued -> sending -> sent -> delivered -> opened (the last two only for push)
 * sending -> retrying -> sending ... -> failed
 * skipped: not sent on purpose, `code` says why.
 */
const DELIVERY_STATES = ['queued', 'sending', 'retrying', 'sent', 'delivered', 'opened', 'failed', 'skipped'];

const deliverySchema = new Schema(
  {
    notification: { type: ObjectId, ref: 'Notification', required: true, index: true },
    user: { type: ObjectId, ref: 'User', required: true },
    campaign: { type: ObjectId, ref: 'Campaign' },
    channel: { type: String, enum: CHANNELS, required: true },
    to: { type: String, default: '' }, // the email address, or the number of devices
    status: { type: String, enum: DELIVERY_STATES, default: 'queued' },
    code: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lockedUntil: Date,
    // The device sends this back when the message was shown or opened.
    receipt: { type: String, index: true },
    log: [{ _id: false, at: Date, status: String, detail: String }],
  },
  { timestamps: true },
);
deliverySchema.index({ status: 1, nextAttemptAt: 1 });
deliverySchema.index({ createdAt: -1 });
deliverySchema.index({ campaign: 1 }, { sparse: true });

/** A browser that said yes to push messages. */
const deviceSchema = new Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: String, auth: String },
    name: { type: String, default: '' },
  },
  { timestamps: true },
);

/** An offer that an admin sends to everybody who asked for offers. */
const campaignSchema = new Schema(
  {
    texts: { type: Mixed, required: true }, // { en: { title, body }, hi: ... }
    link: { type: String, default: '/' },
    createdBy: { type: ObjectId, ref: 'User' },
    status: { type: String, enum: ['sending', 'done'], default: 'sending' },
    lastUser: { type: ObjectId, default: null },
    recipients: { type: Number, default: 0 },
  },
  { timestamps: true },
);

/** Lets only one server at a time do the background work. */
const lockSchema = new Schema({ _id: String, until: Date });

module.exports = {
  TOPICS,
  CHANNELS,
  TYPES,
  DELIVERY_STATES,
  Notification: model('Notification', notificationSchema),
  Delivery: model('Delivery', deliverySchema),
  PushDevice: model('PushDevice', deviceSchema),
  Campaign: model('Campaign', campaignSchema),
  Lock: model('Lock', lockSchema),
};
