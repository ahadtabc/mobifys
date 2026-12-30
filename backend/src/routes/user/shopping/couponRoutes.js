// Coupon Routes: list available promos and apply coupons

import express from 'express';
import {
  applyCoupon,
  getAvailableCoupons,
} from '../../../controllers/user/shopping/couponController.js';
import { protectUser } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

// --- Coupon Endpoints ---
router.get('/available', protectUser, getAvailableCoupons);
router.post('/apply', protectUser, applyCoupon);

export default router;
