// Admin Auth Routes: login, recovery, token refresh, profile, and logout

import express from 'express';
import {
  adminLogin,
  adminForgotPassword,
  verifyAdminOtp,
  resetAdminPassword,
  getAdminMe,
  refreshAdminToken,
  adminLogout,
} from '../../../controllers/admin/auth/adminAuthController.js';
import {
  updateAdminAuthProfile,
  updateAdminPassword,
} from '../../../controllers/admin/account/adminProfileController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';
import upload from '../../../middlewares/uploadMiddleware.js';

const router = express.Router();

// --- Public Auth ---
router.post('/login', adminLogin);
router.post('/refresh', refreshAdminToken);
router.post('/forgot-password', adminForgotPassword);
router.post('/verify-otp', verifyAdminOtp);
router.post('/reset-password', resetAdminPassword);

// --- Protected Session ---
router.get('/me', protectAdmin, adminOnly, getAdminMe);
router.put('/profile', protectAdmin, adminOnly, upload.single('profileImage'), updateAdminAuthProfile);
router.post('/update-password', protectAdmin, adminOnly, updateAdminPassword);
router.put('/update-password', protectAdmin, adminOnly, updateAdminPassword);

// --- Logout ---
router.post('/logout', adminLogout);

export default router;
