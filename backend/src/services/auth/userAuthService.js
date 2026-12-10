// User Auth Service: customer signup, login, and password reset flows

import bcrypt from 'bcryptjs';
import User from '../../models/User.js';
import Otp from '../../models/Otp.js';
import ApiError from '../../utils/ApiError.js';
import { createAndSendOtp, verifyOtpCode } from '../common/otpService.js';
import { revokeAllUserTokens } from '../auth/tokenService.js';
import { normalizeEmail } from '../../validators/authValidator.js';

// --- Config ---
const FORGOT_PASSWORD_RESET_WINDOW_MS = 15 * 60 * 1000;
const GOOGLE_SIGNIN_ACCOUNT_MESSAGE =
  'This account uses Google Sign-In. Please sign in with Google.';
const GOOGLE_SIGNUP_BLOCKED_MESSAGE =
  'This email is already registered with Google.Please sign in with Google instead.';
const GOOGLE_FORGOT_PASSWORD_MESSAGE =
  'This account uses Google Sign-In. Password reset is not available';

// --- Validation ---
const assertPasswordBasedAccount = (user, { statusCode = 400, message } = {}) => {
  if (user && !user.passwordHash && (user.googleId || user.status === 'active')) {
    throw new ApiError(statusCode, message || GOOGLE_SIGNIN_ACCOUNT_MESSAGE, {
      authProvider: 'google',
    });
  }
};

// --- Signup & Verification ---
export const signupUserAccount = async ({ name, email, phone, password }) => {
  const cleanEmail = normalizeEmail(email);
  const existingUser = await User.findOne({ email: cleanEmail });

  if (existingUser && (existingUser.isBlocked || existingUser.status === 'blocked')) {
    throw new ApiError(403, 'Your account has been blocked by Admin. Contact support.');
  }

  assertPasswordBasedAccount(existingUser, {
    statusCode: 409,
    message: GOOGLE_SIGNUP_BLOCKED_MESSAGE,
  });

  if (existingUser && (existingUser.status === 'active' || existingUser.role !== 'user')) {
    throw new ApiError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let user;

  if (existingUser && existingUser.status === 'unverified') {
    existingUser.name = name.trim();
    existingUser.phone = phone?.trim() || '';
    existingUser.passwordHash = passwordHash;
    user = await existingUser.save();
  } else {
    user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      phone: phone?.trim() || '',
      passwordHash,
      role: 'user',
      status: 'unverified',
    });
  }

  const { expiresAt } = await createAndSendOtp({
    email: cleanEmail,
    purpose: 'signup',
    userId: user._id,
  });

  return { email: cleanEmail, expiresAt };
};

export const verifyUserSignupOtp = async ({ email, otp }) => {
  const cleanEmail = normalizeEmail(email);
  const existingUser = await User.findOne({ email: cleanEmail });
  if (!existingUser) {
    throw new ApiError(404, 'User not found');
  }

  assertPasswordBasedAccount(existingUser, {
    statusCode: 409,
    message: GOOGLE_SIGNUP_BLOCKED_MESSAGE,
  });

  await verifyOtpCode({ email: cleanEmail, otp: otp.trim(), purpose: 'signup' });

  existingUser.status = 'active';
  await existingUser.save();
  return existingUser;
};

export const resendUserOtpCode = async ({ email, purpose }) => {
  const cleanEmail = normalizeEmail(email);
  const user = await User.findOne({ email: cleanEmail, role: 'user' })
    .select('_id isBlocked status googleId passwordHash')
    .lean();
  if (!user) {
    throw new ApiError(404, 'Account not found');
  }
  if (user.isBlocked || user.status === 'blocked') {
    throw new ApiError(403, 'Your account has been blocked by Admin. Contact support.');
  }

  assertPasswordBasedAccount(user, {
    statusCode: 400,
    message:
      purpose === 'signup' ? GOOGLE_SIGNUP_BLOCKED_MESSAGE : GOOGLE_FORGOT_PASSWORD_MESSAGE,
  });

  if (purpose === 'forgot_password') {
    await Otp.deleteMany({
      email: cleanEmail,
      purpose: 'forgot_password',
      verifiedAt: { $ne: null },
    });
  }

  const { expiresAt } = await createAndSendOtp({
    email: cleanEmail,
    purpose,
    userId: user._id,
  });

  return { expiresAt };
};

// --- Login ---
export const authenticateUser = async ({ email, password }) => {
  const cleanEmail = normalizeEmail(email);
  const user = await User.findOne({ email: cleanEmail, role: 'user' });
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.isBlocked || user.status === 'blocked') {
    throw new ApiError(403, 'Your account has been blocked by Admin. Contact support.');
  }

  if (user.status === 'unverified') {
    throw new ApiError(403, 'Please verify your email via OTP before signing in.', {
      needsVerification: true,
    });
  }

  assertPasswordBasedAccount(user, {
    statusCode: 400,
    message: GOOGLE_SIGNIN_ACCOUNT_MESSAGE,
  });

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  return user;
};

// --- Forgot & Reset Password ---
export const sendUserForgotPasswordOtp = async ({ email }) => {
  const cleanEmail = normalizeEmail(email);
  const user = await User.findOne({ email: cleanEmail, role: 'user' })
    .select('_id isBlocked status googleId passwordHash')
    .lean();
  if (!user) {
    throw new ApiError(404, 'No account found with this email');
  }
  if (user.isBlocked || user.status === 'blocked') {
    throw new ApiError(403, 'Your account has been blocked by Admin. Contact support.');
  }

  assertPasswordBasedAccount(user, {
    statusCode: 400,
    message: GOOGLE_FORGOT_PASSWORD_MESSAGE,
  });

  await Otp.deleteMany({ email: cleanEmail, purpose: 'forgot_password' });

  const { expiresAt } = await createAndSendOtp({
    email: cleanEmail,
    purpose: 'forgot_password',
    userId: user._id,
  });

  return { email: cleanEmail, expiresAt };
};

export const verifyUserForgotPasswordOtp = async ({ email, otp }) => {
  const cleanEmail = normalizeEmail(email);
  const user = await User.findOne({ email: cleanEmail, role: 'user' })
    .select('_id status googleId passwordHash')
    .lean();
  if (!user) {
    throw new ApiError(404, 'No account found with this email');
  }

  assertPasswordBasedAccount(user, {
    statusCode: 400,
    message: GOOGLE_FORGOT_PASSWORD_MESSAGE,
  });

  const record = await verifyOtpCode({
    email: cleanEmail,
    otp: otp.trim(),
    purpose: 'forgot_password',
  });

  record.expiresAt = new Date(Date.now() + FORGOT_PASSWORD_RESET_WINDOW_MS);
  await record.save();

  return { email: cleanEmail, verifiedUntil: record.expiresAt };
};

export const resetUserPasswordWithOtp = async ({ email, newPassword }) => {
  const cleanEmail = normalizeEmail(email);
  const verifiedOtp = await Otp.findOne({
    email: cleanEmail,
    purpose: 'forgot_password',
    verifiedAt: { $ne: null },
    expiresAt: { $gt: new Date() },
  })
    .select('_id')
    .lean();

  if (!verifiedOtp) {
    throw new ApiError(403, 'Please verify your OTP before resetting your password');
  }

  const user = await User.findOne({ email: cleanEmail, role: 'user' });
  if (!user) {
    throw new ApiError(404, 'No account found with this email');
  }

  assertPasswordBasedAccount(user, {
    statusCode: 400,
    message: GOOGLE_FORGOT_PASSWORD_MESSAGE,
  });

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordChangedAt = new Date();
  await user.save();
  await Promise.all([
    Otp.deleteMany({ email: cleanEmail, purpose: 'forgot_password' }),
    revokeAllUserTokens(user._id, 'user'),
  ]);
};
