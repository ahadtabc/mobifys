// Admin Coupon Routes: create, list, update, toggle, and delete coupons

import express from 'express';
import {
  createCoupon,
  deleteCoupon,
  getCoupons,
  toggleCouponStatus,
  updateCoupon,
} from '../../../controllers/admin/marketing/couponController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

// --- Get ---
router.get('/', getCoupons);

// --- Create ---
router.post('/', createCoupon);

// --- Update ---
router.put('/:id', updateCoupon);
router.patch('/:id/toggle-status', toggleCouponStatus);

// --- Delete ---
router.delete('/:id', deleteCoupon);

export default router;
