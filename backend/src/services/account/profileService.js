// Account Profile Service: manage profile, email change, and password

import bcrypt from 'bcryptjs';
import User from '../../models/User.js';
import Address from '../../models/Address.js';
import Otp from '../../models/Otp.js';
import ApiError from '../../utils/ApiError.js';
import { isGoogleOnlyUser, stripSensitiveUserFields } from '../../utils/serializers.js';
import { syncProfileImage } from '../common/r2Service.js';
import { createAndSendOtp, verifyOtpCode } from '../common/otpService.js';
import { getScopeForRole, revokeAllUserTokens } from '../auth/tokenService.js';
import {
  normalizeEmail,
  validateEmailAddress,
  validateIndianPhone,
} from '../../validators/authValidator.js';

const CURRENT_EMAIL_WINDOW_MS = 15 * 60 * 1000;
const GOOGLE_MANAGED_MSG = 'Email and password are managed by Google for Google Sign-In accounts';

const assertNonGoogleAccount = async (userId) => {
  const user = await User.findById(userId).select('googleId passwordHash').lean();
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  if (isGoogleOnlyUser(user)) {
    throw new ApiError(403, GOOGLE_MANAGED_MSG);
  }
};

// --- Profile ---
export const fetchUserProfile = async (userId) => {
  const [user, addresses] = await Promise.all([
    User.findById(userId).lean(),
    Address.find({ userId, status: 'active' })
      .sort({ isDefault: -1, createdAt: -1 })
      .lean(),
  ]);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return { user: stripSensitiveUserFields(user), addresses };
};

export const updateProfileDetails = async ({ userId, name, phone, file, removeProfileImage }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (name && name.trim()) {
    user.name = name.trim();
  }
  if (phone !== undefined) {
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    user.phone = cleanPhone ? validateIndianPhone(cleanPhone) : '';
  }

  user.profileImage = await syncProfileImage({
    currentImageUrl: user.profileImage,
    file,
    removeImage: removeProfileImage === 'true' || removeProfileImage === true,
    folder: 'profiles',
  });

  await user.save();
  return user;
};

// --- Email Change ---
const assertCurrentEmailVerified = async (userId, currentEmail) => {
  const verifiedRecord = await Otp.findOne({
    userId,
    email: currentEmail,
    purpose: 'current_email_verify',
    verifiedAt: { $ne: null },
    expiresAt: { $gt: new Date() },
  })
    .select('_id')
    .lean();

  if (!verifiedRecord) {
    throw new ApiError(403, 'Please verify your current registered email with OTP first');
  }
};

export const requestCurrentEmailVerification = async ({ userId, currentEmail, enteredEmail }) => {
  await assertNonGoogleAccount(userId);
  const cleanEnteredEmail = normalizeEmail(enteredEmail);
  if (cleanEnteredEmail !== currentEmail) {
    throw new ApiError(400, 'Entered email does not match your current registered email');
  }

  await Otp.deleteMany({ userId, purpose: 'current_email_verify' });

  const { expiresAt } = await createAndSendOtp({
    email: currentEmail,
    purpose: 'current_email_verify',
    userId,
  });

  return { email: currentEmail, expiresAt };
};

export const confirmCurrentEmailVerification = async ({ userId, currentEmail, enteredEmail, otp }) => {
  await assertNonGoogleAccount(userId);
  const cleanEnteredEmail = normalizeEmail(enteredEmail);
  if (cleanEnteredEmail !== currentEmail) {
    throw new ApiError(400, 'Entered email does not match your current registered email');
  }

  const record = await verifyOtpCode({
    email: currentEmail,
    otp: otp.trim(),
    purpose: 'current_email_verify',
  });

  record.expiresAt = new Date(Date.now() + CURRENT_EMAIL_WINDOW_MS);
  await record.save();

  return { email: currentEmail, verifiedUntil: record.expiresAt };
};

export const requestUserEmailChange = async ({ userId, currentEmail, newEmail }) => {
  await assertNonGoogleAccount(userId);
  await assertCurrentEmailVerified(userId, currentEmail);

  const cleanNewEmail = validateEmailAddress(newEmail);
  if (cleanNewEmail === currentEmail) {
    throw new ApiError(400, 'Please enter a different email address');
  }

  const emailTaken = await User.findOne({ email: cleanNewEmail }).select('_id').lean();
  if (emailTaken) {
    throw new ApiError(409, 'This email is already in use');
  }

  const { expiresAt } = await createAndSendOtp({
    email: cleanNewEmail,
    purpose: 'email_change',
    userId,
  });

  return { email: cleanNewEmail, expiresAt };
};

export const confirmUserEmailChange = async ({ userId, currentEmail, newEmail, otp }) => {
  await assertNonGoogleAccount(userId);
  await assertCurrentEmailVerified(userId, currentEmail);

  const cleanNewEmail = normalizeEmail(newEmail);
  await verifyOtpCode({ email: cleanNewEmail, otp: otp.trim(), purpose: 'email_change' });

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { email: cleanNewEmail } },
    { new: true }
  );

  await Otp.deleteMany({ userId, purpose: 'current_email_verify' });

  return stripSensitiveUserFields(user);
};

// --- Password Change ---
export const changeAccountPassword = async ({ userId, currentPassword, newPassword }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  if (isGoogleOnlyUser(user)) {
    throw new ApiError(403, GOOGLE_MANAGED_MSG);
  }

  if (user.passwordHash) {
    if (!currentPassword) {
      throw new ApiError(400, 'Current password is required');
    }
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(401, 'Current password is incorrect');
    }
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordChangedAt = new Date();
  await user.save();
  await revokeAllUserTokens(user._id, getScopeForRole(user.role));

  return user;
};
