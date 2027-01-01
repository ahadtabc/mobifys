// Admin User Routes: list, inspect, and block/unblock customers

import express from 'express';
import {
  getAllUsers,
  getReferralsOverview,
  getUserById,
  toggleBlockUser,
  toggleVerificationUser,
} from '../../../controllers/admin/users/userManagementController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

// --- Get Users ---
router.get('/', getAllUsers);
router.get('/referrals', getReferralsOverview);
router.get('/:id', getUserById);

// --- Update ---
router.patch('/:id/toggle-block', toggleBlockUser);
router.patch('/:id/toggle-verification', toggleVerificationUser);

export default router;