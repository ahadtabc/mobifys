import asyncHandler from '../../../utils/asyncHandler.js';
import { sanitizeUser } from '../../../utils/serializers.js';
import { requireFields, validatePasswordPair } from '../../../validators/authValidator.js';
import issueAuthTokens from '../../../services/auth/tokenService.js';
import {
  changeAccountPassword,
  fetchUserProfile,
  updateProfileDetails,
} from '../../../services/account/profileService.js';

export const getUserProfile = asyncHandler(async (req, res) => {
  const { user, addresses } = await fetchUserProfile(req.user._id);
  res.status(200).json({ success: true, user, addresses });
});

export const updateUserProfile = asyncHandler(async (req, res) => {
  const { name, phone, removeProfileImage } = req.body;
  const user = await updateProfileDetails({
    userId: req.user._id,
    name,
    phone,
    file: req.file,
    removeProfileImage,
  });

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user: sanitizeUser(user),
  });
});

export const changeUserPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;
  requireFields([newPassword, confirmPassword], 'New password fields are required');
  validatePasswordPair(newPassword, confirmPassword);

  const user = await changeAccountPassword({
    userId: req.user._id,
    currentPassword,
    newPassword,
  });
  await issueAuthTokens({ req, res, user, keepSignedIn: false });

  res.status(200).json({
    success: true,
    message: 'Password changed successfully',
  });
});
