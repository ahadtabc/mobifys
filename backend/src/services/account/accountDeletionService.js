// Account Deletion Service: OTP-verified soft deletion, 30-day Recycle Bin recovery, and permanent purge

import bcrypt from 'bcryptjs';
import User from '../../models/User.js';
import Product from '../../models/Product.js';
import Order from '../../models/Order.js';
import Wallet from '../../models/Wallet.js';
import Cart from '../../models/Cart.js';
import Address from '../../models/Address.js';
import Otp from '../../models/Otp.js';
import RefreshToken from '../../models/RefreshToken.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { createAndSendOtp, verifyOtpCode } from '../common/otpService.js';
import { revokeAllUserTokens } from '../auth/tokenService.js';
import { deleteFromR2 } from '../common/r2Service.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

export const ACCOUNT_RECOVERY_DAYS = 30;
const RECOVERY_WINDOW_MS = ACCOUNT_RECOVERY_DAYS * 24 * 60 * 60 * 1000;

// --- 1. Request OTP for Account Deletion ---
export const requestAccountDeleteOtp = async ({ userId, fullName, email, password }) => {
  const user = await User.findOne({ _id: userId, role: 'user', isDeleted: { $ne: true } })
    .select('+passwordHash')
    .lean();

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User account not found');
  }

  const cleanName = String(fullName || '').trim().toLowerCase();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!cleanName || cleanName !== String(user.name || '').trim().toLowerCase()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Full name does not match your account');
  }

  if (!cleanEmail || cleanEmail !== String(user.email || '').trim().toLowerCase()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Email address does not match your account');
  }

  // Normal email/password accounts must verify their password; Google-only accounts have no passwordHash.
  if (user.passwordHash) {
    if (!password) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Password is required to delete your account');
    }
    const isMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!isMatch) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Incorrect password');
    }
  }

  await createAndSendOtp({
    email: user.email,
    userId: user._id,
    purpose: 'account_delete',
    userName: user.name,
  });

  return {
    email: user.email,
    message: `Verification OTP sent to ${user.email}`,
  };
};

// --- 2. Soft Delete User Account (Moves to 30-Day Recycle Bin) ---
export const softDeleteUserAccount = async (userId) => {
  const user = await User.findOne({ _id: userId, role: 'user', isDeleted: { $ne: true } });
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User account not found or already deleted');
  }

  // Keep all product reviews visible on the storefront, anonymized as "Deleted User".
  const productsWithReviews = await Product.find({
    'reviews.userId': user._id,
  });

  for (const product of productsWithReviews) {
    let changed = false;
    for (const rev of product.reviews) {
      if (String(rev.userId) === String(user._id)) {
        rev.userName = 'Deleted User';
        rev.isDeletedUser = true;
        changed = true;
      }
    }
    if (changed) {
      await product.save();
    }
  }

  if (productsWithReviews.length > 0) {
    invalidateStorefrontCatalogCache();
  }

  const now = new Date();
  user.isDeleted = true;
  user.deletedAt = now;
  user.scheduledPermanentDeleteAt = new Date(now.getTime() + RECOVERY_WINDOW_MS);
  user.deletedReviewsSnapshot = [];
  await user.save();

  await revokeAllUserTokens(user._id, 'user');

  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    deletedAt: user.deletedAt,
    scheduledPermanentDeleteAt: user.scheduledPermanentDeleteAt,
  };
};

// --- 3. Confirm Self-Deletion with OTP ---
export const confirmAccountDeleteWithOtp = async ({ userId, otp }) => {
  const user = await User.findOne({ _id: userId, role: 'user', isDeleted: { $ne: true } })
    .select('_id email')
    .lean();

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User account not found');
  }

  await verifyOtpCode({
    email: user.email,
    otp,
    purpose: 'account_delete',
  });

  const deleted = await softDeleteUserAccount(user._id);
  return {
    ...deleted,
    recoveryDays: ACCOUNT_RECOVERY_DAYS,
  };
};

// --- 4. Admin: Restore Soft-Deleted Account within 30 Days ---
export const restoreDeletedUserAccount = async (userId) => {
  const user = await User.findOne({ _id: userId, role: 'user', isDeleted: true });
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Deleted user account not found in Recycle Bin');
  }

  if (
    user.scheduledPermanentDeleteAt &&
    Date.now() > new Date(user.scheduledPermanentDeleteAt).getTime()
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      '30-day recovery window has expired for this account'
    );
  }

  // Restore reviewer name on preserved product reviews
  const productsWithReviews = await Product.find({
    'reviews.userId': user._id,
  });

  for (const product of productsWithReviews) {
    let changed = false;
    for (const rev of product.reviews) {
      if (String(rev.userId) === String(user._id)) {
        rev.userName = user.name;
        rev.isDeletedUser = false;
        changed = true;
      }
    }
    if (changed) {
      await product.save();
    }
  }

  if (productsWithReviews.length > 0) {
    invalidateStorefrontCatalogCache();
  }

  user.isDeleted = false;
  user.deletedAt = null;
  user.scheduledPermanentDeleteAt = null;
  user.deletedReviewsSnapshot = [];
  user.requiresUnblockOtp = true;
  await user.save();

  return {
    _id: user._id,
    name: user.name,
    email: user.email,
  };
};

// --- 5. Permanently Delete User Account, Related DB Records, and Profile R2 Media ---
// Preserves product reviews (and their photos) marked as "Deleted User".
export const permanentlyDeleteUserAccount = async (userId) => {
  const user = await User.findOne({ _id: userId, role: 'user' }).lean();
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User account not found');
  }

  // Ensure any reviews by this user remain visible as "Deleted User"
  const productsWithReviews = await Product.find({ 'reviews.userId': user._id });
  for (const product of productsWithReviews) {
    let changed = false;
    for (const rev of product.reviews) {
      if (String(rev.userId) === String(user._id) && !rev.isDeletedUser) {
        rev.userName = 'Deleted User';
        rev.isDeletedUser = true;
        changed = true;
      }
    }
    if (changed) {
      await product.save();
    }
  }

  if (productsWithReviews.length > 0) {
    invalidateStorefrontCatalogCache();
  }

  // Delete user's profile image from R2 (best-effort so DB purge still completes)
  if (user.profileImage) {
    await deleteFromR2(user.profileImage).catch(() => {});
  }

  // Delete all related DB documents
  await Promise.all([
    Order.deleteMany({ user: user._id }),
    Wallet.deleteMany({ user: user._id }),
    Cart.deleteMany({ user: user._id }),
    Address.deleteMany({ userId: user._id }),
    Otp.deleteMany({ $or: [{ userId: user._id }, { email: user.email }] }),
    RefreshToken.deleteMany({ user: user._id }),
    User.updateMany({ referredBy: user._id }, { $set: { referredBy: null } }),
  ]);

  await User.deleteOne({ _id: user._id });

  return { _id: user._id, email: user.email };
};

// --- 6. Scheduled Job: Purge Accounts Past 30-Day Recycle Bin Window ---
export const purgeExpiredDeletedUsers = async () => {
  const expiredUsers = await User.find({
    role: 'user',
    isDeleted: true,
    scheduledPermanentDeleteAt: { $lte: new Date() },
  })
    .select('_id')
    .lean();

  let purgedCount = 0;
  for (const entry of expiredUsers) {
    await permanentlyDeleteUserAccount(entry._id);
    purgedCount += 1;
  }
  return purgedCount;
};
