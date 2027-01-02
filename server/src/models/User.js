const { Schema, model } = require('mongoose');
const { LANGUAGE_CODES } = require('../i18n/notifications');

const codeSchema = new Schema(
  { hash: String, expiresAt: Date, sentAt: Date, attempts: { type: Number, default: 0 } },
  { _id: false },
);

const bothChannels = () => ({
  email: { type: Boolean, default: true },
  push: { type: Boolean, default: true },
});

/** Offers stay off until the person asks for them. Messages about a booking start on. */
const notifySchema = new Schema(
  {
    email: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
    offers: { type: Boolean, default: false },
    reminderHours: { type: [Number], default: [24, 3] },
    topics: {
      booking: bothChannels(),
      cancellation: bothChannels(),
      schedule: bothChannels(),
      reminder: bothChannels(),
      offer: bothChannels(),
    },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'moderator', 'admin'], default: 'user' },
    emailVerified: { type: Boolean, default: false },
    bio: { type: String, default: '' },
    homeCity: { type: String, default: '' },
    phone: { type: String, default: '' },
    language: { type: String, enum: LANGUAGE_CODES, default: 'en' },
    // False while nobody has picked one. The first device then decides.
    languageChosen: { type: Boolean, default: false },
    notify: { type: notifySchema, default: () => ({}) },
    suspendedUntil: { type: Date, default: null },
    suspendReason: { type: String, default: '' },
    // Raised when the password changes, which signs out every other device.
    tokenVersion: { type: Number, default: 0, select: false },
    verifyCode: { type: codeSchema, select: false },
    resetCode: { type: codeSchema, select: false },
  },
  { timestamps: true },
);

userSchema.methods.isSuspended = function isSuspended() {
  return Boolean(this.suspendedUntil && this.suspendedUntil > new Date());
};

/** Accounts from before the language selector have only the language of their notifications. */
userSchema.methods.chosenLanguage = function chosenLanguage() {
  return this.languageChosen || this.language !== 'en' ? this.language : null;
};

/** What the signed-in person sees about themselves. */
userSchema.methods.toPrivate = function toPrivate() {
  return {
    ...this.toPublic(),
    email: this.email,
    phone: this.phone,
    suspendedUntil: this.isSuspended() ? this.suspendedUntil : null,
    suspendReason: this.isSuspended() ? this.suspendReason : '',
    language: this.chosenLanguage(),
  };
};

/** What anybody may see. Never add the email or phone here. */
userSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    name: this.name,
    role: this.role,
    verified: this.emailVerified,
    bio: this.bio,
    homeCity: this.homeCity,
    joinedAt: this.createdAt,
  };
};

module.exports = model('User', userSchema);
