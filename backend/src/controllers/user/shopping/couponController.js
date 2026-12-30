// Coupon Controller: list and apply storefront promo coupons

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { COUPON_MESSAGES } from '../../../constants/messages.js';
import { getUserCart } from '../../../services/shopping/cartService.js';
import {
  listStorefrontCoupons,
  validateCouponForCartItems,
} from '../../../services/shopping/couponService.js';

// --- Get Available Coupons ---
export const getAvailableCoupons = asyncHandler(async (req, res) => {
  const coupons = await listStorefrontCoupons(req.user?._id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    coupons,
  });
});

// --- Apply Coupon ---
export const applyCoupon = asyncHandler(async (req, res) => {
  const cart = await getUserCart(req.user._id);
  const requestedIds = Array.isArray(req.body?.selectedItemIds)
    ? new Set(req.body.selectedItemIds.map((id) => String(id)))
    : null;
  const selectedItems = requestedIds
    ? cart.items.filter((item) => requestedIds.has(String(item._id)))
    : cart.items.filter((item) => item.isSelected !== false);
  const selectedSubtotalSale = selectedItems.reduce(
    (sum, item) => (item.isOutOfStock ? sum : sum + (Number(item.lineSale) || 0)),
    0
  );

  const result = await validateCouponForCartItems({
    code: req.body.code,
    items: selectedItems,
    subtotalSale: selectedSubtotalSale,
    userId: req.user._id,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: COUPON_MESSAGES.applied(result.coupon.code),
    ...result,
  });
});
