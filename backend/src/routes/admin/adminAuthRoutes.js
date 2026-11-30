import express from 'express';
import {
  adminLogin,
  adminForgotPassword,
  verifyAdminOtp,
  resetAdminPassword,
  updateAdminPassword,
  updateAdminProfile,
  getAdminMe,
  refreshAdminToken,
  adminLogout,
} from '../../controllers/admin/adminAuthController.js';
import {
  requestCurrentEmailOtp,
  verifyCurrentEmail,
  requestEmailChangeOtp,
  verifyEmailChange,
} from '../../controllers/user/profileController.js';
import { protectAdmin, adminOnly } from '../../middlewares/authMiddleware.js';
import upload from '../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.post('/login', adminLogin);
router.post('/refresh', refreshAdminToken);
router.post('/forgot-password', adminForgotPassword);
router.post('/verify-otp', verifyAdminOtp);
router.post('/reset-password', resetAdminPassword);
router.get('/me', protectAdmin, adminOnly, getAdminMe);
router.put('/profile', protectAdmin, adminOnly, upload.single('profileImage'), updateAdminProfile);
router.post('/profile/request-current-email-otp', protectAdmin, adminOnly, requestCurrentEmailOtp);
router.post('/profile/verify-current-email', protectAdmin, adminOnly, verifyCurrentEmail);
router.post('/profile/request-email-change', protectAdmin, adminOnly, requestEmailChangeOtp);
router.post('/profile/verify-email-change', protectAdmin, adminOnly, verifyEmailChange);
router.post('/update-password', protectAdmin, adminOnly, updateAdminPassword);
router.put('/update-password', protectAdmin, adminOnly, updateAdminPassword);
router.post('/logout', adminLogout);

export default router;