// Order Return & Cancel Service: handle full/item cancellations and return requests

import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { creditWallet } from '../account/walletService.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { restoreStockForOrderItems } from './orderStockService.js';
import {
  decrementOrderCouponAndOfferUsage,
  findUserOrderOrThrow,
  recalculateOrderTotalsAfterItemCancel,
} from './orderHelpers.js';

const CANCELLABLE_STATUSES = new Set([
  'Pending',
  'Placed',
  'Confirmed',
  'Packed',
  'Shipped',
]);

const RETURN_WINDOW_DAYS = 7;

const findOrderItemOrThrow = (order, itemId) => {
  const targetItem = order.items.find(
    (item) =>
      String(item._id) === String(itemId) ||
      String(item.product) === String(itemId)
  );
  if (!targetItem) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.ITEM_NOT_FOUND);
  }
  return targetItem;
};

const validateReturnSubmission = (order, reason = '', item = null) => {
  const cleanReason = String(reason || '').trim().replace(/\s+/g, ' ');

  if (!cleanReason) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_REASON_REQUIRED);
  }
  if (cleanReason.length < 5) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_REASON_TOO_SHORT);
  }
  if (cleanReason.length > 500) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_REASON_TOO_LONG);
  }

  const effectiveStatus = item?.fulfillmentStatus || order.status;
  if (effectiveStatus !== 'Delivered') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_ONLY_DELIVERED);
  }

  const deliveredAtRef = order.deliveredAt || order.updatedAt || order.createdAt;
  if (deliveredAtRef) {
    const windowMs = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    if (Date.now() - new Date(deliveredAtRef).getTime() > windowMs) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_WINDOW_EXPIRED);
    }
  }

  return cleanReason;
};

/**
 * Cancel an entire user order, restore stock, and refund to wallet if already paid.
 */
export const cancelUserOrder = async ({ userId, orderId, reason = '' }) => {
  const order = await findUserOrderOrThrow(userId, orderId);

  if (!CANCELLABLE_STATUSES.has(order.status)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.CANNOT_CANCEL);
  }

  const activeItems = order.items.filter((item) => item.status !== 'Cancelled');
  const hasNonCancellableActiveItem = activeItems.some(
    (item) => item.fulfillmentStatus && !CANCELLABLE_STATUSES.has(item.fulfillmentStatus)
  );
  if (hasNonCancellableActiveItem) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.CANNOT_CANCEL);
  }

  const cleanReason = String(reason || '').trim();
  const now = new Date();

  if (order.stockDeducted !== false) {
    await restoreStockForOrderItems(activeItems);
    await decrementOrderCouponAndOfferUsage(order);
  }

  order.items.forEach((item) => {
    if (item.status !== 'Cancelled') {
      item.status = 'Cancelled';
      item.cancellationReason = cleanReason;
      item.cancelledAt = now;
    }
  });

  order.status = 'Cancelled';
  order.cancellationReason = cleanReason;
  order.cancelledAt = now;

  // Direct refund to wallet if the order was already Paid (Razorpay or Wallet)
  if (order.paymentStatus === 'Paid') {
    const refundNow = Math.max(
      0,
      Number(order.finalTotal || 0) - Number(order.refundAmount || 0)
    );
    if (refundNow > 0) {
      await creditWallet({
        userId: order.user,
        amount: refundNow,
        source: 'ORDER_CANCEL',
        description: `Refund for cancelled order ${order.orderNumber}`,
        orderId: order._id,
      });
      order.refundAmount = Number(order.refundAmount || 0) + refundNow;
      order.refundCredited = true;
      order.paymentStatus = 'Refunded';
    }
  }

  await order.save();
  return order.toObject();
};

/**
 * Cancel a single item from an order, recalculate totals, and refund the difference if paid.
 */
export const cancelUserOrderItem = async ({
  userId,
  orderId,
  itemId,
  reason = '',
}) => {
  const order = await findUserOrderOrThrow(userId, orderId);

  if (!CANCELLABLE_STATUSES.has(order.status)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.CANNOT_CANCEL);
  }

  const targetItem = findOrderItemOrThrow(order, itemId);
  if (targetItem.status === 'Cancelled') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.ITEM_ALREADY_CANCELLED);
  }

  const effectiveItemStatus = targetItem.fulfillmentStatus || order.status;
  if (!CANCELLABLE_STATUSES.has(effectiveItemStatus)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.CANNOT_CANCEL);
  }

  const cleanReason = String(reason || '').trim();
  const now = new Date();

  if (order.stockDeducted !== false) {
    await restoreStockForOrderItems([targetItem]);
  }

  targetItem.status = 'Cancelled';
  targetItem.cancellationReason = cleanReason;
  targetItem.cancelledAt = now;

  const remainingActive = order.items.filter((item) => item.status !== 'Cancelled');
  const prevFinalTotal = Number(order.finalTotal || 0);

  if (remainingActive.length === 0) {
    order.status = 'Cancelled';
    order.cancellationReason = cleanReason;
    order.cancelledAt = now;
    if (order.stockDeducted !== false) {
      await decrementOrderCouponAndOfferUsage(order);
    }
  } else {
    recalculateOrderTotalsAfterItemCancel(order, remainingActive);
  }

  if (order.paymentStatus === 'Paid') {
    const refundNow =
      remainingActive.length === 0
        ? Math.max(0, prevFinalTotal - Number(order.refundAmount || 0))
        : Math.max(0, prevFinalTotal - Number(order.finalTotal || 0));

    if (refundNow > 0) {
      await creditWallet({
        userId: order.user,
        amount: refundNow,
        source: 'ORDER_CANCEL',
        description: `Refund for cancelled item (${targetItem.name}) in ${order.orderNumber}`,
        orderId: order._id,
      });
      order.refundAmount = Number(order.refundAmount || 0) + refundNow;
      order.refundCredited = true;
      if (remainingActive.length === 0) {
        order.paymentStatus = 'Refunded';
      }
    }
  }

  await order.save();
  return order.toObject();
};

/**
 * Request a return for all active delivered items in an order.
 */
export const returnUserOrder = async ({ userId, orderId, reason = '' }) => {
  const order = await findUserOrderOrThrow(userId, orderId);

  if (
    order.status === 'Returned' ||
    ['Requested', 'Approved', 'Completed'].includes(order.returnStatus)
  ) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_ALREADY_REQUESTED);
  }

  const cleanReason = validateReturnSubmission(order, reason);
  const activeItems = order.items.filter((item) => item.status === 'Active');
  if (activeItems.length === 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_ALREADY_REQUESTED);
  }

  const now = new Date();
  activeItems.forEach((item) => {
    item.status = 'Return Requested';
    item.returnReason = cleanReason;
    item.returnRequestedAt = now;
  });

  order.returnStatus = 'Requested';
  order.returnReason = cleanReason;
  order.returnRequestedAt = now;

  await order.save();
  return order.toObject();
};

/**
 * Request a return for a single delivered item in an order.
 */
export const returnUserOrderItem = async ({
  userId,
  orderId,
  itemId,
  reason = '',
}) => {
  const order = await findUserOrderOrThrow(userId, orderId);
  const targetItem = findOrderItemOrThrow(order, itemId);

  if (['Return Requested', 'Return Approved', 'Returned'].includes(targetItem.status)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.ITEM_RETURN_ALREADY_REQUESTED
    );
  }
  if (targetItem.status !== 'Active') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.ITEM_NOT_RETURNABLE);
  }

  const cleanReason = validateReturnSubmission(order, reason, targetItem);
  const now = new Date();

  targetItem.status = 'Return Requested';
  targetItem.returnReason = cleanReason;
  targetItem.returnRequestedAt = now;
  order.returnStatus = 'Requested';
  if (!order.returnReason) order.returnReason = cleanReason;
  order.returnRequestedAt = order.returnRequestedAt || now;

  await order.save();
  return order.toObject();
};
