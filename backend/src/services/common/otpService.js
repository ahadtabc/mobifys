// OTP Service: generate, send, and verify 6-digit OTPs

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import Otp from '../../models/Otp.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { AUTH_MESSAGES } from '../../constants/messages.js';
import { sendOtpEmail } from '../common/emailService.js';

const OTP_TTL_MS = 2 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;

// --- Create & Send OTP ---
export const createAndSendOtp = async ({ email, purpose, userId = null }) => {
  // Resend cooldown: at most one fresh OTP per email+purpose per 30s.
  const latestOtp = await Otp.findOne({ email, purpose })
    .sort({ createdAt: -1 })
    .select('createdAt')
    .lean();
  if (
    latestOtp?.createdAt &&
    Date.now() - new Date(latestOtp.createdAt).getTime() < OTP_RESEND_COOLDOWN_MS
  ) {
    throw new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, AUTH_MESSAGES.OTP_RESEND_TOO_SOON);
  }

  await Otp.deleteMany({ email, purpose, verifiedAt: null });

  const plainOtp = crypto.randomInt(100000, 999999).toString();
  const otpHash = await bcrypt.hash(plainOtp, 10);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await Otp.create({
    userId,
    email,
    otpHash,
    purpose,
    expiresAt,
  });

  await sendOtpEmail(email, plainOtp, purpose);
  return { expiresAt };
};

// --- Verify OTP ---
export const verifyOtpCode = async ({ email, otp, purpose }) => {
  const record = await Otp.findOne({ email, purpose, verifiedAt: null }).sort({
    createdAt: -1,
  });

  if (!record) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.OTP_NOT_FOUND_OR_USED);
  }

  if (record.expiresAt < new Date()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.OTP_EXPIRED);
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.OTP_TOO_MANY_ATTEMPTS);
  }

  const isMatch = await bcrypt.compare(otp, record.otpHash);
  if (!isMatch) {
    record.attempts += 1;
    await record.save();
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, AUTH_MESSAGES.OTP_INVALID);
  }

  record.verifiedAt = new Date();
  await record.save();

  return record;
};
