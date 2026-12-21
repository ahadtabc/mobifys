// Admin Auth Service: handle admin login, OTP reset, and profile

import bcrypt from 'bcryptjs';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { AUTH_MESSAGES } from '../../constants/messages.js';
import { createAndSendOtp, verifyOtpCode } from '../common/otpService.js';
import { saveWithSyncedImage } from '../common/r2Service.js';
import { revokeAllUserTokens } from '../auth/tokenService.js';
import {
  normalizeEmail,
  validateFullName,
  validateIndianPhone,
} from '../../validators/authValidator.js';

const ADMIN_ROLES = ['admin'];

// --- Admin Login ---
export const authenticateAdmin = async ({ email, password }) => {
  const admin = await User.findOne({
    email: normalizeEmail(email),
    role: { $in: ADMIN_ROLES },
  });

  if (!admin || !admin.passwordHash) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_ADMIN_CREDENTIALS);
  }

  if (admin.status === 'blocked') {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.ADMIN_ACCOUNT_DISABLED);
  }

  const isMatch = await bcrypt.compare(password, admin.passwordHash);
  if (!isMatch) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_ADMIN_CREDENTIALS);
  }

  return admin;
};

// --- Password Reset (OTP) ---
export const sendAdminForgotPasswordOtp = async ({ email }) => {
  const admin = await User.findOne({
    email: normalizeEmail(email),
    role: { $in: ADMIN_ROLES },
  })
    .select('_id email')
    .lean();

  if (!admin) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ADMIN_ACCOUNT_NOT_FOUND);
  }

  const { expiresAt } = await createAndSendOtp({
    email: admin.email,
    purpose: 'admin_reset',
    userId: admin._id,
  });

  return { email: admin.email, expiresAt };
};

export const verifyAdminResetOtp = async ({ email, otp }) => {
  await verifyOtpCode({
    email: normalizeEmail(email),
    otp: otp.trim(),
    purpose: 'admin_reset',
  });
};

export const resetAdminAccountPassword = async ({ email, newPassword }) => {
  const admin = await User.findOne({
    email: normalizeEmail(email),
    role: { $in: ADMIN_ROLES },
  });

  if (!admin) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ADMIN_NOT_FOUND);
  }

  admin.passwordHash = await bcrypt.hash(newPassword, 10);
  admin.passwordChangedAt = new Date();
  await admin.save();
  await revokeAllUserTokens(admin._id, 'admin');

  return admin.email;
};

// --- Password & Profile Update ---
export const updateAdminAccountPassword = async ({ adminId, currentPassword, newPassword }) => {
  const admin = await User.findById(adminId);
  if (!admin) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ADMIN_NOT_FOUND);
  }

  const isMatch = await bcrypt.compare(currentPassword, admin.passwordHash);
  if (!isMatch) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.ADMIN_CURRENT_PASSWORD_INCORRECT);
  }

  admin.passwordHash = await bcrypt.hash(newPassword, 10);
  admin.passwordChangedAt = new Date();
  await admin.save();
  await revokeAllUserTokens(admin._id, 'admin');

  return admin;
};

export const updateAdminAccountProfile = async ({
  adminId,
  name,
  phone,
  file,
  removeProfileImage,
}) => {
  const admin = await User.findById(adminId);
  if (!admin || !ADMIN_ROLES.includes(admin.role)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ADMIN_NOT_FOUND);
  }

  admin.name = validateFullName(name);
  if (phone !== undefined) {
    const trimmedPhone = typeof phone === 'string' ? phone.trim() : '';
    admin.phone = trimmedPhone ? validateIndianPhone(trimmedPhone) : '';
  }

  await saveWithSyncedImage({
    currentImageUrl: admin.profileImage,
    file,
    removeImage: removeProfileImage === 'true' || removeProfileImage === true,
    folder: 'profiles',
    onSave: async (nextProfileImage) => {
      admin.profileImage = nextProfileImage;
      await admin.save();
    },
  });

  return admin;
};
