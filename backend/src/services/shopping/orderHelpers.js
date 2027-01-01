// Pure helper functions for building, filtering, and recalculating user orders

import crypto from 'crypto';
import Coupon from '../../models/Coupon.js';
import Offer from '../../models/Offer.js';
import Order from '../../models/Order.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { buildSearchRegex } from '../../utils/queryHelpers.js';

export const USER_ORDER_SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  amount_desc: { finalTotal: -1, createdAt: -1 },
  amount_asc: { finalTotal: 1, createdAt: -1 },
};

/**
 * Validate an orderId and return the matching order owned by userId.
 */
export const findUserOrderOrThrow = async (userId, orderId) => {
  validateObjectId(orderId, 'Order');
  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  return order;
};

export const generateOrderNumber = () => {
  const stamp = Date.now().toString(36).toUpperCase();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MOB-${stamp}-${suffix}`;
};

export const buildOrderItemsFromCart = (cartItems = []) =>
  cartItems.map((item) => ({
    product: item.product._id,
    variantId: item.variantId || null,
    name: item.product.name,
    sku: item.product.sku || '',
    image: item.image || item.product.images?.[0] || '',
    selectedColor: item.selectedColor || '',
    selectedTier: item.selectedTier || '',
    quantity: item.quantity,
    regularPrice: item.product.regularPrice,
    salePrice: item.product.salePrice,
    lineTotal: item.lineSale,
    status: 'Active',
  }));

export const buildShippingSnapshot = (address, user) => ({
  label: address.label || 'Home',
  recipientName: address.recipientName || user?.name || '',
  phone: address.phone,
  address: address.address,
  street: address.street || '',
  city: address.city,
  state: address.state || '',
  pin: address.pin,
});

export const buildUserOrderFilter = ({ userId, status = '', search = '' }) => {
  const andConditions = [{ user: userId }];
  const cleanStatus = String(status || '').trim();

  if (cleanStatus && cleanStatus !== 'All') {
    if (cleanStatus === 'Returned') {
      andConditions.push({
        $or: [
          { status: 'Returned' },
          { returnStatus: { $in: ['Requested', 'Approved', 'Rejected', 'Completed'] } },
          {
            'items.status': {
              $in: ['Return Requested', 'Return Approved', 'Return Rejected', 'Returned'],
            },
          },
        ],
      });
    } else {
      andConditions.push({ status: cleanStatus });
    }
  }

  const searchRegex = buildSearchRegex(search);
  if (searchRegex) {
    andConditions.push({
      $or: [
        { orderNumber: searchRegex },
        { 'items.name': searchRegex },
        { 'shippingAddress.city': searchRegex },
      ],
    });
  }

  return andConditions.length === 1 ? andConditions[0] : { $and: andConditions };
};

export const parseOrderCouponCodes = (couponCode) =>
  String(couponCode || '')
    .split(/[,+]/)
    .map((entry) => entry.trim().toUpperCase())
    .filter(Boolean);

export const incrementOrderCouponAndOfferUsage = async (order, options) => {
  const codes = parseOrderCouponCodes(order?.coupon?.code);
  if (codes.length > 0) {
    await Coupon.updateMany(
      { code: { $in: codes }, isDeleted: false },
      { $inc: { usageCount: 1 } },
      options
    );
    await Coupon.updateMany(
      {
        code: { $in: codes },
        isDeleted: false,
        usageLimit: { $gt: 0 },
        $expr: { $gte: ['$usageCount', '$usageLimit'] },
      },
      { $set: { isActive: false } },
      options
    );
  }

  const offerIds = (Array.isArray(order?.appliedOfferIds) ? order.appliedOfferIds : []).filter(
    Boolean
  );
  if (offerIds.length > 0) {
    await Offer.updateMany({ _id: { $in: offerIds } }, { $inc: { usageCount: 1 } }, options);
    await Offer.updateMany(
      {
        _id: { $in: offerIds },
        usageLimit: { $gt: 0 },
        $expr: { $gte: ['$usageCount', '$usageLimit'] },
      },
      { $set: { isActive: false } },
      options
    );
  }
};

export const decrementOrderCouponAndOfferUsage = async (order, options) => {
  const codes = parseOrderCouponCodes(order?.coupon?.code);
  if (codes.length > 0) {
    await Coupon.updateMany(
      { code: { $in: codes }, isDeleted: false, usageCount: { $gt: 0 } },
      { $inc: { usageCount: -1 } },
      options
    );
  }

  const offerIds = (Array.isArray(order?.appliedOfferIds) ? order.appliedOfferIds : []).filter(
    Boolean
  );
  if (offerIds.length > 0) {
    await Offer.updateMany(
      { _id: { $in: offerIds }, usageCount: { $gt: 0 } },
      { $inc: { usageCount: -1 } },
      options
    );
  }
};

/**
 * Recalculate order subtotals and discounts proportionally after a single item is cancelled.
 */
export const recalculateOrderTotalsAfterItemCancel = (order, remainingActive = []) => {
  const prevSubtotalMrp = Number(order.subtotalMrp) || 0;
  const prevSubtotalSale = Number(order.subtotalSale) || 0;
  const prevOfferDiscount = Math.max(0, prevSubtotalMrp - prevSubtotalSale);
  const prevReferralDiscount = Math.max(
    0,
    (Number(order.totalDiscount) || 0) - prevOfferDiscount
  );

  const subtotalMrp = remainingActive.reduce(
    (sum, item) => sum + (Number(item.regularPrice) || 0) * item.quantity,
    0
  );
  const subtotalSale = remainingActive.reduce(
    (sum, item) => sum + (Number(item.lineTotal) || 0),
    0
  );

  const ratio = prevSubtotalSale > 0 ? subtotalSale / prevSubtotalSale : 0;
  const totalDiscount = Math.max(0, subtotalMrp - subtotalSale);
  const couponDiscount = Math.min(
    subtotalSale,
    Math.round((Number(order.couponDiscount) || 0) * ratio)
  );
  const referralDiscount = Math.min(
    Math.max(0, subtotalSale - couponDiscount),
    Math.round(prevReferralDiscount * ratio)
  );

  order.subtotalMrp = subtotalMrp;
  order.subtotalSale = subtotalSale;
  order.totalDiscount = totalDiscount + referralDiscount;
  order.couponDiscount = couponDiscount;

  order.finalTotal = Math.max(
    0,
    subtotalSale -
      couponDiscount -
      referralDiscount +
      (order.taxAmount || 0) +
      (order.shippingFee || 0)
  );
};
