// Admin Profile Routes: view, update profile, and change password

import express from 'express';
import {
  getAdminProfile,
  updateAdminProfile,
  updateAdminPassword,
} from '../../../controllers/admin/account/adminProfileController.js';
import { protectAdmin } from '../../../middlewares/authMiddleware.js';
import upload from '../../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.use(protectAdmin);

// --- Get ---
router.get('/', getAdminProfile);

// --- Update ---
router.put('/', upload.single('profileImage'), updateAdminProfile);
router.put('/change-password', updateAdminPassword);

export default router;
