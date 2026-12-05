import asyncHandler from '../../utils/asyncHandler.js';
import { sanitizeUser } from '../../utils/serializers.js';
import { requireFields } from '../../validators/authValidator.js';
import {
  confirmCurrentEmailVerification,
  confirmUserEmailChange,
  requestCurrentEmailVerification,
  requestUserEmailChange,
} from '../../services/account/profileService.js';

export const requestCurrentEmailOtp = asyncHandler(async (req, res) => {
  const { currentEmail } = req.body;
  requireFields([currentEmail], 'Current registered email address is required');

  const { email, expiresAt } = await requestCurrentEmailVerification({
    userId: req.user._id,
    currentEmail: req.user.email,
    enteredEmail: currentEmail,
  });

  res.status(200).json({
    success: true,
    message: `Verification OTP sent to ${email}`,
    expiresAt,
  });
});

export const verifyCurrentEmail = asyncHandler(async (req, res) => {
  const { currentEmail, otp } = req.body;
  requireFields([currentEmail, otp], 'Current email and 6-digit OTP are required');

  const { verifiedUntil } = await confirmCurrentEmailVerification({
    userId: req.user._id,
    currentEmail: req.user.email,
    enteredEmail: currentEmail,
    otp,
  });

  res.status(200).json({
    success: true,
    message: 'Current email verified! You can now enter your new email address.',
    verifiedUntil,
  });
});

export const requestEmailChangeOtp = asyncHandler(async (req, res) => {
  const { newEmail } = req.body;
  requireFields([newEmail], 'New email address is required');

  const { email, expiresAt } = await requestUserEmailChange({
    userId: req.user._id,
    currentEmail: req.user.email,
    newEmail,
  });

  res.status(200).json({
    success: true,
    message: `Verification OTP sent to ${email}`,
    expiresAt,
  });
});

export const verifyEmailChange = asyncHandler(async (req, res) => {
  const { newEmail, otp } = req.body;
  requireFields([newEmail, otp], 'New email and OTP are required');

  const updatedAccount = await confirmUserEmailChange({
    userId: req.user._id,
    currentEmail: req.user.email,
    newEmail,
    otp,
  });

  res.status(200).json({
    success: true,
    message: 'Email address updated and verified!',
    email: updatedAccount.email,
    user: sanitizeUser(updatedAccount),
  });
});
