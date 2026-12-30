// User Profile: manage profile, password, and email changes

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { AUTH_MESSAGES, USER_MESSAGES } from '../../../constants/messages.js';
import { sanitizeUser } from '../../../utils/serializers.js';
import { clearAuthCookies } from '../../../services/auth/tokenService.js';
import {
  requestAccountDeleteOtp,
  confirmAccountDeleteWithOtp,
} from '../../../services/account/accountDeletionService.js';
import { requireFields, validatePasswordPair } from '../../../validators/authValidator.js';
import issueAuthTokens from '../../../services/auth/tokenService.js';
import {
  changeAccountPassword,
  confirmCurrentEmailVerification,
  confirmUserEmailChange,
  fetchUserProfile,
  getUserReferralsSummary,
  requestCurrentEmailVerification,
  requestUserEmailChange,
  updateProfileDetails,
} from '../../../services/account/profileService.js';

// --- Profile Read & Update ---
export const getUserProfile = asyncHandler(async (req, res) => {
  const { user, addresses } = await fetchUserProfile(req.user._id);
  res.status(HTTP_STATUS.OK).json({ success: true, user, addresses });
});

export const getMyReferrals = asyncHandler(async (req, res) => {
  const data = await getUserReferralsSummary(req.user._id);
  res.status(HTTP_STATUS.OK).json({ success: true, ...data });
});

export const updateUserProfile = asyncHandler(async (req, res) => {
  const { name, phone, removeProfileImage } = req.body;
  const user = await updateProfileDetails({
    userId: req.user._id,
    name,
    phone,
    file: req.file,
    removeProfileImage,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.PROFILE_UPDATED,
    user: sanitizeUser(user),
  });
});

// --- Change Password ---
export const changeUserPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  requireFields([newPassword, confirmPassword], USER_MESSAGES.NEW_PASSWORD_FIELDS_REQUIRED);
  validatePasswordPair(newPassword, confirmPassword);

  const user = await changeAccountPassword({
    userId: req.user._id,
    currentPassword,
    newPassword,
  });
  await issueAuthTokens({ req, res, user, keepSignedIn: false });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.PASSWORD_CHANGED,
  });
});

// --- Email Change ---
export const requestCurrentEmailOtp = asyncHandler(async (req, res) => {
  const { currentEmail } = req.body;
  requireFields([currentEmail], USER_MESSAGES.CURRENT_EMAIL_REQUIRED);

  const { email, expiresAt } = await requestCurrentEmailVerification({
    userId: req.user._id,
    currentEmail: req.user.email,
    enteredEmail: currentEmail,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.verificationOtpSent(email),
    expiresAt,
  });
});

export const verifyCurrentEmail = asyncHandler(async (req, res) => {
  const { currentEmail, otp } = req.body;
  requireFields([currentEmail, otp], USER_MESSAGES.CURRENT_EMAIL_AND_OTP_REQUIRED);

  const { verifiedUntil } = await confirmCurrentEmailVerification({
    userId: req.user._id,
    currentEmail: req.user.email,
    enteredEmail: currentEmail,
    otp,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.CURRENT_EMAIL_VERIFIED,
    verifiedUntil,
  });
});

export const requestEmailChangeOtp = asyncHandler(async (req, res) => {
  const { newEmail } = req.body;
  requireFields([newEmail], USER_MESSAGES.NEW_EMAIL_REQUIRED);

  const { email, expiresAt } = await requestUserEmailChange({
    userId: req.user._id,
    currentEmail: req.user.email,
    newEmail,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.verificationOtpSent(email),
    expiresAt,
  });
});

export const verifyEmailChange = asyncHandler(async (req, res) => {
  const { newEmail, otp } = req.body;
  requireFields([newEmail, otp], USER_MESSAGES.NEW_EMAIL_AND_OTP_REQUIRED);

  const updatedAccount = await confirmUserEmailChange({
    userId: req.user._id,
    currentEmail: req.user.email,
    newEmail,
    otp,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.EMAIL_UPDATED_VERIFIED,
    email: updatedAccount.email,
    user: sanitizeUser(updatedAccount),
  });
});

// --- Delete Account (OTP Verified -> 30-Day Recycle Bin) ---
export const requestDeleteAccountOtp = asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;
  requireFields([fullName, email], 'Full name and email are required');

  const result = await requestAccountDeleteOtp({
    userId: req.user._id,
    fullName,
    email,
    password,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

export const confirmDeleteAccount = asyncHandler(async (req, res) => {
  const { otp } = req.body;
  requireFields([otp], 'Verification OTP is required');

  const result = await confirmAccountDeleteWithOtp({
    userId: req.user._id,
    otp,
  });

  clearAuthCookies(res, 'user');

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Your account has been deleted and moved to the 30-day recovery bin.',
    deletedAccount: result,
  });
});
