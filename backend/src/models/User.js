import mongoose from 'mongoose';
import crypto from 'crypto';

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
      enum: ['user', 'admin', 'super_admin'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['active', 'blocked', 'unverified'],
      default() {
        return this.role === 'user' ? 'unverified' : undefined;
      },
    },
    isBlocked: {
      type: Boolean,
      default() {
        return this.role === 'user' ? false : undefined;
      },
    },
    mustChangePassword: {
      type: Boolean,
      default() {
        return this.role === 'user' ? false : undefined;
      },
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    walletBalance: {
      type: Number,
      default() {
        return this.role === 'user' ? 0 : undefined;
      },
    },
    wishlist: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
        },
      ],
      default() {
        return this.role === 'user' ? [] : undefined;
      },
    },
    referralCode: {
      type: String,
      unique: true,
    },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default() {
        return this.role === 'user' ? null : undefined;
      },
    },
    googleId: {
      type: String,
      default() {
        return this.role === 'user' ? null : undefined;
      },
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, isBlocked: 1, createdAt: -1 });
userSchema.index({ googleId: 1 }, { sparse: true });

userSchema.pre('save', async function () {
  if (this.role === 'user' && !this.referralCode) {
    this.referralCode = 'MOB-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  }
});

const User = mongoose.model('User', userSchema);
export default User;