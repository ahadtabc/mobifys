
// User Auth Service: customer signup, login, and password reset flows

import bcrypt from 'bcryptjs';
import User from '../../models/User.js';
import Otp from '../../models/Otp.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { AUTH_MESSAGES, USER_MESSAGES } from '../../constants/messages.js';
import { createAndSendOtp, verifyOtpCode } from '../common/otpService.js';
import { revokeAllUserTokens } from '../auth/tokenService.js';
import { normalizeEmail } from '../../validators/authValidator.js';

// --- Config ---
const FORGOT_PASSWORD_RESET_WINDOW_MS = 15 * 60 * 1000;

// --- Validation ---
const assertPasswordBasedAccount = (
  user,
  { statusCode = HTTP_STATUS.BAD_REQUEST, message } = {}
) => {
  if (user && !user.passwordHash && (user.googleId || user.status === 'active')) {
    throw new ApiError(statusCode, message || AUTH_MESSAGES.GOOGLE_SIGNIN_ACCOUNT, {
      authProvider: 'google',
    });
  }
};

// --- Signup & Verification ---
export const signupUserAccount = async ({
  name,
  email,
  phone,
  password,
  referralCode = '',
}) => {
  const cleanEmail = normalizeEmail(email);

  const existingUser = await User.findOne({ email: cleanEmail });

  if (existingUser && (existingUser.isBlocked || existingUser.status === 'blocked')) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.ACCOUNT_BLOCKED_BY_ADMIN);
  }

  assertPasswordBasedAccount(existingUser, {
    statusCode: HTTP_STATUS.CONFLICT,
    message: AUTH_MESSAGES.GOOGLE_SIGNUP_BLOCKED,
  });

  if (existingUser && (existingUser.status === 'active' || existingUser.role !== 'user')) {
    throw new ApiError(HTTP_STATUS.CONFLICT, AUTH_MESSAGES.EMAIL_ALREADY_REGISTERED);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // --- Referral Validation ---
  let referrer = null;

  const cleanReferralCode = String(referralCode || '').trim().toUpperCase();

  if (cleanReferralCode) {
    referrer = await User.findOne({
      referralCode: cleanReferralCode,
      role: 'user',
      status: 'active',
      isBlocked: { $ne: true },
    })
      .select('_id')
      .lean();

    if (!referrer) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Invalid referral code'
      );
    }
  }

  let user;

  if (existingUser && existingUser.status === 'unverified') {
    existingUser.name = name.trim();
    existingUser.phone = phone?.trim() || '';
    existingUser.passwordHash = passwordHash;
    existingUser.referredBy = referrer?._id || null;

    user = await existingUser.save();
  } else {
    user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      phone: phone?.trim() || '',
      passwordHash,
      role: 'user',
      status: 'unverified',
      referredBy: referrer?._id || null,
    });
  }

  const { expiresAt } = await createAndSendOtp({
    email: cleanEmail,
    purpose: 'signup',
    userId: user._id,
  });

  return { email: cleanEmail, expiresAt };
};

export const sendLoginVerificationOtp = async ({ email, purpose, userId }) => {
  try {
    await createAndSendOtp({ email, purpose, userId });
  } catch (err) {
    // Allow user to proceed to the OTP screen if a code was already sent within cooldown.
    if (err.statusCode !== HTTP_STATUS.TOO_MANY_REQUESTS) {
      throw err;
    }
  }
};

export const verifyUserSignupOtp = async ({ email, otp, purpose = 'signup' }) => {
  const cleanEmail = normalizeEmail(email);

  const existingUser = await User.findOne({ email: cleanEmail });

  if (!existingUser) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }

  if (existingUser.isBlocked || existingUser.status === 'blocked') {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.ACCOUNT_BLOCKED_BY_ADMIN);
  }

  const effectivePurpose =
    purpose === 'unblock_verify' || existingUser.requiresUnblockOtp
      ? 'unblock_verify'
      : 'signup';

  if (effectivePurpose === 'signup') {
    assertPasswordBasedAccount(existingUser, {
      statusCode: HTTP_STATUS.CONFLICT,
      message: AUTH_MESSAGES.GOOGLE_SIGNUP_BLOCKED,
    });
  }

  await verifyOtpCode({
    email: cleanEmail,
    otp: otp.trim(),
    purpose: effectivePurpose,
  });

  existingUser.status = 'active';
  existingUser.emailVerified = true;
  existingUser.requiresUnblockOtp = false;

  await existingUser.save();

  return existingUser;
};

export const resendUserOtpCode = async ({ email, purpose }) => {
  const cleanEmail = normalizeEmail(email);

  const user = await User.findOne({ email: cleanEmail, role: 'user' })
    .select('_id isBlocked status googleId passwordHash')
    .lean();

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ACCOUNT_NOT_FOUND);
  }

  if (user.isDeleted) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'This account has been deleted and is in the 30-day recovery bin. Contact support to restore it.'
    );
  }

  if (user.isBlocked || user.status === 'blocked') {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.ACCOUNT_BLOCKED_BY_ADMIN);
  }

  if (purpose !== 'unblock_verify') {
    assertPasswordBasedAccount(user, {
      statusCode: HTTP_STATUS.BAD_REQUEST,
      message:
        purpose === 'signup'
          ? AUTH_MESSAGES.GOOGLE_SIGNUP_BLOCKED
          : AUTH_MESSAGES.GOOGLE_FORGOT_PASSWORD,
    });
  }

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
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_CREDENTIALS);
  }

  if (user.isDeleted) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'This account has been deleted and is in the 30-day recovery bin. Contact support to restore it.'
    );
  }

  if (user.isBlocked || user.status === 'blocked') {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.ACCOUNT_BLOCKED_BY_ADMIN);
  }

  assertPasswordBasedAccount(user, {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    message: AUTH_MESSAGES.GOOGLE_SIGNIN_ACCOUNT,
  });

  const isMatch = await bcrypt.compare(password, user.passwordHash);

  if (!isMatch) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, AUTH_MESSAGES.INVALID_CREDENTIALS);
  }

  if (user.requiresUnblockOtp) {
    await sendLoginVerificationOtp({
      email: cleanEmail,
      purpose: 'unblock_verify',
      userId: user._id,
    });
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.UNBLOCK_OTP_REQUIRED, {
      needsVerification: true,
      purpose: 'unblock_verify',
    });
  }

  if (user.status === 'unverified') {
    await sendLoginVerificationOtp({
      email: cleanEmail,
      purpose: 'signup',
      userId: user._id,
    });
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.VERIFY_EMAIL_BEFORE_LOGIN, {
      needsVerification: true,
      purpose: 'signup',
    });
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
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ACCOUNT_NOT_FOUND_EMAIL);
  }

  if (user.isDeleted) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'This account has been deleted and is in the 30-day recovery bin. Contact support to restore it.'
    );
  }

  if (user.isBlocked || user.status === 'blocked') {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.ACCOUNT_BLOCKED_BY_ADMIN);
  }

  assertPasswordBasedAccount(user, {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    message: AUTH_MESSAGES.GOOGLE_FORGOT_PASSWORD,
  });

  await Otp.deleteMany({
    email: cleanEmail,
    purpose: 'forgot_password',
  });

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
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ACCOUNT_NOT_FOUND_EMAIL);
  }

  assertPasswordBasedAccount(user, {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    message: AUTH_MESSAGES.GOOGLE_FORGOT_PASSWORD,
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
    throw new ApiError(HTTP_STATUS.FORBIDDEN, AUTH_MESSAGES.VERIFY_OTP_BEFORE_RESET);
  }

  const user = await User.findOne({
    email: cleanEmail,
    role: 'user',
  });

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, AUTH_MESSAGES.ACCOUNT_NOT_FOUND_EMAIL);
  }

  assertPasswordBasedAccount(user, {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    message: AUTH_MESSAGES.GOOGLE_FORGOT_PASSWORD,
  });

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordChangedAt = new Date();

  await user.save();

  await Promise.all([
    Otp.deleteMany({
      email: cleanEmail,
      purpose: 'forgot_password',
    }),
    revokeAllUserTokens(user._id, 'user'),
  ]);
};
