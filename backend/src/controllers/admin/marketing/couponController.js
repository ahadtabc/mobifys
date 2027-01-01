// Admin Coupon Controller: manage promotional discount coupons

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { COUPON_MESSAGES } from '../../../constants/messages.js';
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
    status: req.query.status,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Create Coupon ---
export const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await createAdminCoupon(req.body);
  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: COUPON_MESSAGES.created(coupon.code),
    coupon,
  });
});

// --- Update Coupon ---
export const updateCoupon = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Coupon');
  const coupon = await updateAdminCoupon(req.params.id, req.body);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: COUPON_MESSAGES.updated(coupon.code),
    coupon,
  });
});

export const toggleCouponStatus = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Coupon');
  const coupon = await toggleAdminCouponStatus(req.params.id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: COUPON_MESSAGES.statusToggled(coupon.code, coupon.isActive),
    coupon,
  });
});

// --- Delete Coupon ---
export const deleteCoupon = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Coupon');
  await softDeleteAdminCoupon(req.params.id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: COUPON_MESSAGES.DELETED,
  });
});
