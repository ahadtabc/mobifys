import express from 'express';
import {
  getAdminProfile,
  updateAdminProfile,
} from '../../controllers/admin/adminProfileController.js';
import {
  requestCurrentEmailOtp,
  verifyCurrentEmail,
  requestEmailChangeOtp,
  verifyEmailChange,
  changeUserPassword,
} from '../../controllers/user/profileController.js';
import { protectAdmin } from '../../middlewares/authMiddleware.js';
import upload from '../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.use(protectAdmin);

router.get('/', getAdminProfile);
router.put('/', upload.single('profileImage'), updateAdminProfile);
router.post('/request-current-email-otp', requestCurrentEmailOtp);
router.post('/verify-current-email', verifyCurrentEmail);
router.post('/request-email-change', requestEmailChangeOtp);
router.post('/verify-email-change', verifyEmailChange);
router.put('/change-password', changeUserPassword);

export default router;
