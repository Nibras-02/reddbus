const { Schema, model } = require('mongoose');

const codeSchema = new Schema(
  { hash: String, expiresAt: Date, sentAt: Date, attempts: { type: Number, default: 0 } },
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

/** What the signed-in person sees about themselves. */
userSchema.methods.toPrivate = function toPrivate() {
  return {
    ...this.toPublic(),
    email: this.email,
    phone: this.phone,
    suspendedUntil: this.isSuspended() ? this.suspendedUntil : null,
    suspendReason: this.isSuspended() ? this.suspendReason : '',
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
