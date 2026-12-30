// User Model: customer and admin accounts, wallets, and wishlists

import mongoose from 'mongoose';
import crypto from 'crypto';

// --- Helpers ---
const userOnlyDefault = (factory) =>
  function () {
    if (this.role !== 'user') return undefined;
    return typeof factory === 'function' ? factory() : factory;
  };

// --- Schema ---
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    passwordHash: {
      type: String,
      default: null,
    },
    profileImage: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['active', 'blocked', 'unverified'],
      default() {
        return this.role === 'user' ? 'unverified' : undefined;
      },
    },
    // True once the account email is verified (signup OTP or Google SSO).
    // Preserved across block/unblock so verification state is never lost.
    emailVerified: {
      type: Boolean,
      default: userOnlyDefault(false),
    },
    isBlocked: {
      type: Boolean,
      default: userOnlyDefault(false),
    },
    requiresUnblockOtp: {
      type: Boolean,
      default: userOnlyDefault(false),
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    walletBalance: {
      type: Number,
      default: userOnlyDefault(0),
    },
    wishlist: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
        },
      ],
      default: userOnlyDefault(() => []),
    },
    referralCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: userOnlyDefault(null),
    },
    referralWelcomeGiftUsed: {
      type: Boolean,
      default: userOnlyDefault(false),
    },
    referralRewardStatus: {
      type: String,
      enum: ['none', 'pending', 'credited', 'forfeited'],
      default: userOnlyDefault('pending'),
    },
    googleId: {
      type: String,
      default: userOnlyDefault(null),
    },
    isDeleted: {
      type: Boolean,
      default: userOnlyDefault(false),
      index: true,
    },
    deletedAt: {
      type: Date,
      default: userOnlyDefault(null),
    },
    scheduledPermanentDeleteAt: {
      type: Date,
      default: userOnlyDefault(null),
      index: true,
    },
    deletedReviewsSnapshot: {
      type: [
        {
          productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
          review: { type: mongoose.Schema.Types.Mixed, required: true },
        },
      ],
      default: userOnlyDefault([]),
    },
  },
  { timestamps: true }
);

// --- Indexes ---
userSchema.index({ role: 1, isBlocked: 1, createdAt: -1 });
userSchema.index({ googleId: 1 }, { sparse: true });

// --- Middleware ---
userSchema.pre('save', async function () {
  if (this.role === 'user') {
    if (!this.referralCode) {
      this.referralCode = 'MOB-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    }
    return;
  }

  this.referralCode = undefined;
  this.referredBy = undefined;
  this.referralWelcomeGiftUsed = undefined;
  this.referralRewardStatus = undefined;
  this.emailVerified = undefined;
  this.isBlocked = undefined;
  this.requiresUnblockOtp = undefined;
  this.walletBalance = undefined;
  this.wishlist = undefined;
  this.googleId = undefined;
  this.isDeleted = undefined;
  this.deletedAt = undefined;
  this.scheduledPermanentDeleteAt = undefined;
  this.deletedReviewsSnapshot = undefined;
});

const User = mongoose.model('User', userSchema);
export default User;
