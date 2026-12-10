// Admin Auth Controller: handle admin sign-in, OTP reset, and sessions

import asyncHandler from '../../../utils/asyncHandler.js';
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
  requireFields([email, password], 'Email and password are required');

  const admin = await authenticateAdmin({ email, password });
  await issueAuthTokens({ req, res, user: admin, keepSignedIn: Boolean(keepSignedIn) });

  res.status(200).json({
    success: true,
    message: 'Signed in to Admin Console',
    admin: sanitizeAdmin(admin),
  });
});

// --- Forgot Password & OTP Reset ---
export const adminForgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  requireFields([email], 'Work email address is required');

  const { email: adminEmail, expiresAt } = await sendAdminForgotPasswordOtp({ email });

  res.status(200).json({
    success: true,
    message: `Verification OTP sent to ${adminEmail}`,
    expiresAt,
  });
});

export const verifyAdminOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  requireFields([email, otp], 'Email and 6-digit OTP are required');

  await verifyAdminResetOtp({ email, otp });

  res.status(200).json({
    success: true,
    message: 'Admin OTP verified. You may now set a new password.',
  });
});

export const resetAdminPassword = asyncHandler(async (req, res) => {
  const { email, newPassword, confirmPassword } = req.body;
  requireFields([email, newPassword, confirmPassword], 'All fields are required');
  validatePasswordPair(newPassword, confirmPassword);

  const account = await resetAdminAccountPassword({ email, newPassword });

  res.status(200).json({
    success: true,
    message: 'Admin password updated successfully',
    account,
  });
});

// --- Profile & Session Lifecycle ---
export const getAdminMe = asyncHandler(async (req, res) => {
  res.status(200).json({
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

  res.status(200).json({
    success: true,
    message: 'Admin session refreshed',
    admin: sanitizeAdmin(result.user),
  });
});

export const adminLogout = asyncHandler(async (req, res) => {
  await revokeSessionToken(req, res, 'admin');
  res.status(200).json({ success: true, message: 'Logged out from Admin Console' });
});
