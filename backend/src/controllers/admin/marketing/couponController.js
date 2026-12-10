// Admin Coupon Controller: manage promotional discount coupons

import asyncHandler from '../../../utils/asyncHandler.js';
import { validateObjectId } from '../../../validators/authValidator.js';
import {
  createAdminCoupon,
  listAdminCoupons,
  softDeleteAdminCoupon,
  toggleAdminCouponStatus,
  updateAdminCoupon,
} from '../../../services/shopping/couponService.js';

// --- Get Coupons ---
export const getCoupons = asyncHandler(async (req, res) => {
  const result = await listAdminCoupons({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

// --- Create Coupon ---
export const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await createAdminCoupon(req.body);
  res.status(201).json({
    success: true,
    message: `Coupon ${coupon.code} created`,
    coupon,
  });
});

// --- Update Coupon ---
export const updateCoupon = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Coupon');
  const coupon = await updateAdminCoupon(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: `Coupon ${coupon.code} updated`,
    coupon,
  });
});

export const toggleCouponStatus = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Coupon');
  const coupon = await toggleAdminCouponStatus(req.params.id);
  res.status(200).json({
    success: true,
    message: coupon.isActive
      ? `${coupon.code} is now Active`
      : `${coupon.code} is now Paused`,
    coupon,
  });
});

// --- Delete Coupon ---
export const deleteCoupon = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Coupon');
  await softDeleteAdminCoupon(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Coupon deleted',
  });
});
