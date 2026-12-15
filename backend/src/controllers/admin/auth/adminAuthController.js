// Admin Auth Controller: handle admin sign-in, OTP reset, and sessions

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { AUTH_MESSAGES } from '../../../constants/messages.js';
import { sanitizeAdmin } from '../../../utils/serializers.js';
import { requireFields, validatePasswordPair } from '../../../validators/authValidator.js';
import issueAuthTokens, {
  revokeSessionToken,
  rotateRefreshToken,
} from '../../../services/auth/tokenService.js';
import {
  authenticateAdmin,
  resetAdminAccountPassword,
  sendAdminForgotPasswordOtp,
  verifyAdminResetOtp,
} from '../../../services/auth/adminAuthService.js';

// --- Sign-In ---
export const adminLogin = asyncHandler(async (req, res) => {
  const { email, password, keepSignedIn } = req.body;
  requireFields([email, password], AUTH_MESSAGES.EMAIL_AND_PASSWORD_REQUIRED);

  const admin = await authenticateAdmin({ email, password });
  await issueAuthTokens({ req, res, user: admin, keepSignedIn: Boolean(keepSignedIn) });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.ADMIN_SIGNED_IN,
    admin: sanitizeAdmin(admin),
  });
});

// --- Forgot Password & OTP Reset ---
export const adminForgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  requireFields([email], AUTH_MESSAGES.WORK_EMAIL_REQUIRED);

  const { email: adminEmail, expiresAt } = await sendAdminForgotPasswordOtp({ email });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.verificationOtpSent(adminEmail),
    expiresAt,
  });
});

export const verifyAdminOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  requireFields([email, otp], AUTH_MESSAGES.EMAIL_AND_6_DIGIT_OTP_REQUIRED);

  await verifyAdminResetOtp({ email, otp });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.ADMIN_OTP_VERIFIED,
  });
});

export const resetAdminPassword = asyncHandler(async (req, res) => {
  const { email, newPassword, confirmPassword } = req.body;
  requireFields([email, newPassword, confirmPassword], AUTH_MESSAGES.ALL_FIELDS_REQUIRED);
  validatePasswordPair(newPassword, confirmPassword);

  const account = await resetAdminAccountPassword({ email, newPassword });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.ADMIN_PASSWORD_UPDATED,
    account,
  });
});

// --- Profile & Session Lifecycle ---
export const getAdminMe = asyncHandler(async (req, res) => {
  res.status(HTTP_STATUS.OK).json({
    success: true,
    admin: sanitizeAdmin(req.user),
  });
});

export const refreshAdminToken = asyncHandler(async (req, res) => {
  const result = await rotateRefreshToken({ req, res, scope: 'admin' });
  if (!result.ok) {
    return res.status(result.status).json({
      success: false,
      ...(result.code ? { code: result.code } : {}),
      message: result.message,
    });
  }

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.ADMIN_SESSION_REFRESHED,
    admin: sanitizeAdmin(result.user),
  });
});

export const adminLogout = asyncHandler(async (req, res) => {
  await revokeSessionToken(req, res, 'admin');
  res.status(HTTP_STATUS.OK).json({ success: true, message: AUTH_MESSAGES.ADMIN_LOGGED_OUT });
});
