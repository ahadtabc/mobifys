// User Auth: signup, login, password reset, and sessions

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { AUTH_MESSAGES } from '../../../constants/messages.js';
import { resolveClientBaseUrl } from '../../../config/env.js';
import { sanitizeUser } from '../../../utils/serializers.js';
import {
  requireFields,
  validateEmailAddress,
  validateFullName,
  validateIndianPhone,
  validatePasswordPair,
  validateStrongPassword,
} from '../../../validators/authValidator.js';
import issueAuthTokens, {
  revokeSessionToken,
  rotateRefreshToken,
} from '../../../services/auth/tokenService.js';
import {
  authenticateUser,
  resendUserOtpCode,
  resetUserPasswordWithOtp,
  sendLoginVerificationOtp,
  sendUserForgotPasswordOtp,
  signupUserAccount,
  verifyUserForgotPasswordOtp,
  verifyUserSignupOtp,
} from '../../../services/auth/userAuthService.js';

// --- Signup & Verification ---
export const signupUser = asyncHandler(async (req, res) => {
  const { name, email, phone, password, confirmPassword, referralCode } = req.body;
  requireFields([name, email, phone, password, confirmPassword]);

  const cleanName = validateFullName(name);
  const cleanEmail = validateEmailAddress(email);
  const formattedPhone = validateIndianPhone(phone);
  validateStrongPassword(password, confirmPassword);

  const { email: registeredEmail, expiresAt } = await signupUserAccount({
    name: cleanName,
    email: cleanEmail,
    phone: formattedPhone,
    password,
    referralCode,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.verificationOtpSent(registeredEmail),
    email: registeredEmail,
    expiresAt,
  });
});

export const verifySignupOtp = asyncHandler(async (req, res) => {
  const { email, otp, purpose } = req.body;
  requireFields([email, otp], AUTH_MESSAGES.EMAIL_AND_OTP_REQUIRED);

  const user = await verifyUserSignupOtp({ email, otp, purpose });
  await issueAuthTokens({ req, res, user, keepSignedIn: false });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.ACCOUNT_VERIFIED,
    user: sanitizeUser(user),
  });
});

export const resendUserOtp = asyncHandler(async (req, res) => {
  const { email, purpose } = req.body;
  requireFields([email, purpose], AUTH_MESSAGES.EMAIL_AND_OTP_PURPOSE_REQUIRED);

  const { expiresAt } = await resendUserOtpCode({ email, purpose });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.OTP_RESENT,
    expiresAt,
  });
});

// --- Login ---
export const loginUser = asyncHandler(async (req, res) => {
  const { email, password, rememberMe } = req.body;
  requireFields([email, password], AUTH_MESSAGES.EMAIL_AND_PASSWORD_REQUIRED);

  const user = await authenticateUser({ email, password });
  await issueAuthTokens({ req, res, user, keepSignedIn: Boolean(rememberMe) });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.welcomeBack(user.name),
    user: sanitizeUser(user),
  });
});

// --- Forgot & Reset Password ---
export const forgotUserPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  requireFields([email], AUTH_MESSAGES.EMAIL_ADDRESS_REQUIRED);

  const { email: cleanEmail, expiresAt } = await sendUserForgotPasswordOtp({ email });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.passwordResetOtpSent(cleanEmail),
    email: cleanEmail,
    expiresAt,
  });
});

export const verifyForgotPasswordOtp = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  requireFields([email, otp], AUTH_MESSAGES.EMAIL_AND_6_DIGIT_OTP_REQUIRED);

  const { email: cleanEmail, verifiedUntil } = await verifyUserForgotPasswordOtp({ email, otp });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.OTP_VERIFIED_RESET,
    email: cleanEmail,
    verifiedUntil,
  });
});

export const resetUserPassword = asyncHandler(async (req, res) => {
  const { email, newPassword, confirmPassword } = req.body;
  requireFields([email, newPassword, confirmPassword], AUTH_MESSAGES.ALL_FIELDS_REQUIRED);
  validatePasswordPair(newPassword, confirmPassword);

  await resetUserPasswordWithOtp({ email, newPassword });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.PASSWORD_RESET_SUCCESS,
  });
});

// --- Session, Refresh & OAuth ---
export const getUserMe = asyncHandler(async (req, res) => {
  res.status(HTTP_STATUS.OK).json({
    success: true,
    user: req.user,
  });
});

export const refreshUserToken = asyncHandler(async (req, res) => {
  const result = await rotateRefreshToken({ req, res, scope: 'user' });
  if (!result.ok) {
    return res.status(result.status).json({
      success: false,
      ...(result.code ? { code: result.code } : {}),
      message: result.message,
    });
  }

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: AUTH_MESSAGES.SESSION_REFRESHED,
    user: sanitizeUser(result.user),
  });
});

export const logoutUser = asyncHandler(async (req, res) => {
  await revokeSessionToken(req, res, 'user');
  res.status(HTTP_STATUS.OK).json({ success: true, message: AUTH_MESSAGES.SIGNED_OUT });
});

export const googleAuthCallback = asyncHandler(async (req, res) => {
  const clientBaseUrl = resolveClientBaseUrl(req);
  if (req.user?.requiresUnblockOtp || req.user?.status === 'unverified') {
    const purpose = req.user.requiresUnblockOtp ? 'unblock_verify' : 'signup';
    await sendLoginVerificationOtp({
      email: req.user.email,
      purpose,
      userId: req.user._id,
    });
    return res.redirect(
      `${clientBaseUrl}/verify-otp?email=${encodeURIComponent(req.user.email)}&purpose=${purpose}`
    );
  }

  await issueAuthTokens({ req, res, user: req.user, keepSignedIn: true });
  res.redirect(`${clientBaseUrl}/`);
});
