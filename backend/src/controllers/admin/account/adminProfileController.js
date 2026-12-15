// Admin Profile Controller: get, update profile, and change password

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { AUTH_MESSAGES, USER_MESSAGES } from '../../../constants/messages.js';
import { sanitizeAdmin } from '../../../utils/serializers.js';
import { requireFields, validatePasswordPair } from '../../../validators/authValidator.js';
import issueAuthTokens from '../../../services/auth/tokenService.js';
import {
  updateAdminAccountPassword,
  updateAdminAccountProfile,
} from '../../../services/auth/adminAuthService.js';
import { updateProfileDetails } from '../../../services/account/profileService.js';

// --- Get Profile ---
export const getAdminProfile = asyncHandler(async (req, res) => {
  res.status(HTTP_STATUS.OK).json({ success: true, admin: sanitizeAdmin(req.user) });
});

// --- Update Profile ---
export const updateAdminProfile = asyncHandler(async (req, res) => {
  const { name, phone, removeProfileImage } = req.body;
  const admin = await updateProfileDetails({
    userId: req.user._id,
    name,
    phone,
    file: req.file,
    removeProfileImage,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.PROFILE_UPDATED,
    admin: sanitizeAdmin(admin),
  });
});

export const updateAdminAuthProfile = asyncHandler(async (req, res) => {
  const { name, phone, removeProfileImage } = req.body;
  const admin = await updateAdminAccountProfile({
    adminId: req.user._id,
    name,
    phone,
    file: req.file,
    removeProfileImage,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.ADMIN_PROFILE_UPDATED,
    admin: sanitizeAdmin(admin),
  });
});

// --- Update Password ---
export const updateAdminPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  requireFields([currentPassword, newPassword, confirmPassword], USER_MESSAGES.ALL_PASSWORD_FIELDS_REQUIRED);
  validatePasswordPair(newPassword, confirmPassword);

  const admin = await updateAdminAccountPassword({
    adminId: req.user._id,
    currentPassword,
    newPassword,
  });
  await issueAuthTokens({ req, res, user: admin, keepSignedIn: false });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.ADMIN_PASSWORD_UPDATED,
  });
});
