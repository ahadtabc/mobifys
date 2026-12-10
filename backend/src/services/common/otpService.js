// OTP Service: generate, send, and verify 6-digit OTPs

import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import Otp from '../../models/Otp.js';
import ApiError from '../../utils/ApiError.js';
import { sendOtpEmail } from '../common/emailService.js';

const OTP_TTL_MS = 2 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

// --- Create & Send OTP ---
export const createAndSendOtp = async ({ email, purpose, userId = null }) => {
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
    throw new ApiError(400, 'OTP not found or already used. Please request a new code.');
  }

  if (record.expiresAt < new Date()) {
    throw new ApiError(400, 'OTP has expired. Please click Resend OTP.');
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    throw new ApiError(400, 'Too many failed attempts. Please request a new OTP.');
  }

  const isMatch = await bcrypt.compare(otp, record.otpHash);
  if (!isMatch) {
    record.attempts += 1;
    await record.save();
    throw new ApiError(400, 'Invalid OTP code. Please try again.');
  }

  record.verifiedAt = new Date();
  await record.save();

  return record;
};
