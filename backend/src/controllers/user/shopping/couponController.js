// Coupon Controller: list and apply storefront promo coupons

import asyncHandler from '../../../utils/asyncHandler.js';
import { getUserCart } from '../../../services/shopping/cartService.js';
import {
  listStorefrontCoupons,
  validateCouponForCartItems,
} from '../../../services/shopping/couponService.js';

// --- Get Available Coupons ---
export const getAvailableCoupons = asyncHandler(async (req, res) => {
  const coupons = await listStorefrontCoupons();
  res.status(200).json({
    success: true,
    coupons,
  });
});

// --- Apply Coupon ---
export const applyCoupon = asyncHandler(async (req, res) => {
  const cart = await getUserCart(req.user._id);
  const result = await validateCouponForCartItems({
    code: req.body.code,
    items: cart.items,
    subtotalSale: cart.subtotalSale,
  });

  res.status(200).json({
    success: true,
    message: `Coupon ${result.coupon.code} applied!`,
    ...result,
  });
});
