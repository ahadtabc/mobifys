// Account Profile Service: manage profile, email change, and password

import bcrypt from 'bcryptjs';
import User from '../../models/User.js';
import Address from '../../models/Address.js';
import Otp from '../../models/Otp.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { USER_MESSAGES } from '../../constants/messages.js';
import { isGoogleOnlyUser, stripSensitiveUserFields } from '../../utils/serializers.js';
import { saveWithSyncedImage } from '../common/r2Service.js';
import { createAndSendOtp, verifyOtpCode } from '../common/otpService.js';
import { getScopeForRole, revokeAllUserTokens } from '../auth/tokenService.js';
import {
  normalizeEmail,
  validateEmailAddress,
  validateIndianPhone,
} from '../../validators/authValidator.js';

const CURRENT_EMAIL_WINDOW_MS = 15 * 60 * 1000;

const assertNonGoogleAccount = async (userId) => {
  const user = await User.findById(userId).select('googleId passwordHash').lean();
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }
  if (isGoogleOnlyUser(user)) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_MESSAGES.GOOGLE_MANAGED);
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
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }

  return { user: stripSensitiveUserFields(user), addresses };
};

export const updateProfileDetails = async ({ userId, name, phone, file, removeProfileImage }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }

  if (name && name.trim()) {
    user.name = name.trim();
  }
  if (phone !== undefined) {
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    user.phone = cleanPhone ? validateIndianPhone(cleanPhone) : '';
  }

  await saveWithSyncedImage({
    currentImageUrl: user.profileImage,
    file,
    removeImage: removeProfileImage === 'true' || removeProfileImage === true,
    folder: 'profiles',
    onSave: async (nextProfileImage) => {
      user.profileImage = nextProfileImage;
      await user.save();
    },
  });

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
    throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_MESSAGES.VERIFY_CURRENT_EMAIL_FIRST);
  }
};

export const requestCurrentEmailVerification = async ({ userId, currentEmail, enteredEmail }) => {
  await assertNonGoogleAccount(userId);
  const cleanEnteredEmail = normalizeEmail(enteredEmail);
  if (cleanEnteredEmail !== currentEmail) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_MESSAGES.CURRENT_EMAIL_MISMATCH);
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
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_MESSAGES.CURRENT_EMAIL_MISMATCH);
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
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_MESSAGES.DIFFERENT_EMAIL_REQUIRED);
  }

  const emailTaken = await User.findOne({ email: cleanNewEmail }).select('_id').lean();
  if (emailTaken) {
    throw new ApiError(HTTP_STATUS.CONFLICT, USER_MESSAGES.EMAIL_IN_USE);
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
    { returnDocument: 'after' }
  );

  await Otp.deleteMany({ userId, purpose: 'current_email_verify' });

  return stripSensitiveUserFields(user);
};

// --- Password Change ---
export const changeAccountPassword = async ({ userId, currentPassword, newPassword }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }
  if (isGoogleOnlyUser(user)) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, USER_MESSAGES.GOOGLE_MANAGED);
  }

  if (user.passwordHash) {
    if (!currentPassword) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, USER_MESSAGES.CURRENT_PASSWORD_REQUIRED);
    }
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, USER_MESSAGES.CURRENT_PASSWORD_INCORRECT);
    }
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.passwordChangedAt = new Date();
  await user.save();
  await revokeAllUserTokens(user._id, getScopeForRole(user.role));

  return user;
};

export const getUserReferralsSummary = async (userId) => {
  const referredUsers = await User.find({
    role: 'user',
    referredBy: userId,
  })
    .select('name email status emailVerified createdAt')
    .sort({ createdAt: -1 })
    .lean();

  const verifiedReferrals = referredUsers.filter(
    (u) => u.emailVerified || u.status === 'active'
  ).length;

  return {
    referrerBonus: 200,
    refereeWelcomeGift: 100,
    totalReferredUsers: referredUsers.length,
    verifiedReferrals,
    totalEarned: verifiedReferrals * 200,
    referredUsers: referredUsers.map((u) => {
      const isVerified = Boolean(u.emailVerified || u.status === 'active');
      return {
        _id: u._id,
        name: u.name,
        email: u.email,
        status: isVerified ? 'Active' : 'Pending',
        rewardEarned: isVerified ? 200 : 0,
        createdAt: u.createdAt,
      };
    }),
  };
};
