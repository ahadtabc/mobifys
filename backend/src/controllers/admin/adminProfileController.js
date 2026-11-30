import asyncHandler from '../../utils/asyncHandler.js';
import { sanitizeAdmin } from '../../utils/serializers.js';
import { updateProfileDetails } from '../../services/profileService.js';

export const getAdminProfile = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, admin: sanitizeAdmin(req.user) });
});

export const updateAdminProfile = asyncHandler(async (req, res) => {
  const { name, phone, removeProfileImage } = req.body;
  const admin = await updateProfileDetails({
    userId: req.user._id,
    name,
    phone,
    file: req.file,
    removeProfileImage,
  });

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    admin: sanitizeAdmin(admin),
  });
});
