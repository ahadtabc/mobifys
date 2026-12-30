// Profile Routes: manage user profile, avatar, email, and password

import express from 'express';
import {
  getMyReferrals,
  getUserProfile,
  updateUserProfile,
  changeUserPassword,
  requestCurrentEmailOtp,
  verifyCurrentEmail,
  requestEmailChangeOtp,
  verifyEmailChange,
  requestDeleteAccountOtp,
  confirmDeleteAccount,
} from '../../../controllers/user/account/profileController.js';
import { protectUser } from '../../../middlewares/authMiddleware.js';
import upload from '../../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.use(protectUser);

// --- Profile ---
router.get('/', getUserProfile);
router.get('/referrals', getMyReferrals);
router.put('/', upload.single('profileImage'), updateUserProfile);

// --- Email OTP ---
router.post('/request-current-email-otp', requestCurrentEmailOtp);
router.post('/verify-current-email', verifyCurrentEmail);
router.post('/request-email-change', requestEmailChangeOtp);
router.post('/verify-email-change', verifyEmailChange);

// --- Password ---
router.put('/change-password', changeUserPassword);

// --- Account Deletion ---
router.post('/delete-account/request-otp', requestDeleteAccountOtp);
router.post('/delete-account/confirm', confirmDeleteAccount);

export default router;
