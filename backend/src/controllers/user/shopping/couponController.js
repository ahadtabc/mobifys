import asyncHandler from '../../../utils/asyncHandler.js';
import { getUserCart } from '../../../services/shopping/cartService.js';
import {
  listStorefrontCoupons,
  validateCouponForCartItems,
} from '../../../services/shopping/couponService.js';

export const getAvailableCoupons = asyncHandler(async (req, res) => {
  const coupons = await listStorefrontCoupons();
  res.status(200).json({
    success: true,
    coupons,
  });
});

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
