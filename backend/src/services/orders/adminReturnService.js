// Admin Return Service: list return requests, approve/decline, restore stock, and credit user wallet

import Order from '../../models/Order.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { creditWallet } from '../account/walletService.js';
import { restoreStockForOrderItems } from '../shopping/orderService.js';
import { removeUserReviewForProduct } from '../catalog/reviewService.js';
import {
  buildPaginationMeta,
  buildSearchRegex,
  parsePagination,
} from '../../utils/queryHelpers.js';

const RETURN_ITEM_STATUSES = [
  'Return Requested',
  'Return Approved',
  'Return Rejected',
  'Returned',
];

const BASE_RETURN_FILTER = {
  $or: [
    { status: 'Returned' },
    { returnStatus: { $in: ['Requested', 'Approved', 'Rejected', 'Completed'] } },
    { 'items.status': { $in: RETURN_ITEM_STATUSES } },
  ],
};

const getEffectiveReturnStatus = (order) => {
  if (order.returnStatus && order.returnStatus !== 'None') {
    return order.returnStatus;
  }
  if (order.status === 'Returned') return 'Completed';
  return 'Requested';
};

const computeOrderReturnStatus = (order) => {
  const statuses = (order.items || []).map((item) => item.status);
  if (statuses.includes('Return Requested')) return 'Requested';
  if (statuses.includes('Return Approved')) return 'Approved';
  if (statuses.includes('Returned') || order.status === 'Returned') return 'Completed';
  if (statuses.includes('Return Rejected')) return 'Rejected';
  return 'None';
};

const buildReturnFilter = async ({ search = '', status = 'All' }) => {
  const andConditions = [BASE_RETURN_FILTER];

  const cleanStatus = String(status || 'All').trim();
  if (cleanStatus && cleanStatus !== 'All') {
    if (cleanStatus === 'Completed') {
      andConditions.push({
        $or: [{ returnStatus: 'Completed' }, { status: 'Returned' }],
      });
    } else {
      andConditions.push({ returnStatus: cleanStatus });
    }
  }

  const searchRegex = buildSearchRegex(search);
  if (searchRegex) {
    const matchedUsers = await User.find({
      $or: [{ name: searchRegex }, { email: searchRegex }, { phone: searchRegex }],
    })
      .select('_id')
      .lean();

    const userIds = matchedUsers.map((u) => u._id);

    andConditions.push({
      $or: [
        { orderNumber: searchRegex },
        { 'items.name': searchRegex },
        { 'shippingAddress.recipientName': searchRegex },
        ...(userIds.length > 0 ? [{ user: { $in: userIds } }] : []),
      ],
    });
  }

  return andConditions.length === 1 ? BASE_RETURN_FILTER : { $and: andConditions };
};

// --- List Return Requests ---
export const listAdminReturns = async ({
  page = 1,
  limit = 10,
  search = '',
  status = 'All',
}) => {
  const filter = await buildReturnFilter({ search, status });
  const { page: currentPage, limit: perPage, skip } = parsePagination(page, limit, 50);

  const [orders, total, allReturnOrders] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email phone walletBalance')
      .sort({ returnRequestedAt: -1, returnedAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(perPage)
      .lean(),
    Order.countDocuments(filter),
    Order.find(BASE_RETURN_FILTER)
      .select('status returnStatus')
      .lean(),
  ]);

  const summary = allReturnOrders.reduce(
    (acc, entry) => {
      acc.all += 1;
      const effective = getEffectiveReturnStatus(entry);
      if (effective === 'Requested') acc.requested += 1;
      else if (effective === 'Approved') acc.approved += 1;
      else if (effective === 'Completed') acc.completed += 1;
      else if (effective === 'Rejected') acc.rejected += 1;
      return acc;
    },
    { all: 0, requested: 0, approved: 0, completed: 0, rejected: 0 }
  );

  return {
    returns: orders.map((order) => ({
      ...order,
      effectiveReturnStatus: getEffectiveReturnStatus(order),
    })),
    summary,
    pagination: buildPaginationMeta(total, currentPage, perPage),
  };
};

// --- Calculate Proportional Refund for Returned Items ---
// Refunds only what the buyer actually paid after item-level offers (already
// reflected in item.lineTotal) and order-level discounts (coupon + referral).
const calculateRefundAmount = (order, returnedItems) => {
  const nonCancelledItems = (order.items || []).filter(
    (item) => item.status !== 'Cancelled'
  );
  const totalNonCancelledSale = nonCancelledItems.reduce(
    (sum, item) => sum + (Number(item.lineTotal) || 0),
    0
  );

  const offerDiscount = Math.max(
    0,
    Number(order.subtotalMrp || 0) - Number(order.subtotalSale || 0)
  );
  const referralDiscount = Math.max(
    0,
    Number(order.totalDiscount || 0) - offerDiscount
  );
  const orderLevelDiscount =
    Number(order.couponDiscount || 0) + referralDiscount;

  const alreadyReturnedItems = nonCancelledItems.filter(
    (item) => item.status === 'Returned'
  );
  const hasCancelledItems = (order.items || []).some(
    (item) => item.status === 'Cancelled'
  );

  // When no items were cancelled, order.refundAmount tracks exact return refunds.
  // When items were cancelled, order.finalTotal was already reduced by cancel refunds,
  // so only subtract previously returned items' proportional share.
  const alreadyReturnedAmount = hasCancelledItems
    ? alreadyReturnedItems.reduce((sum, item) => {
        const line = Number(item.lineTotal) || 0;
        const share =
          totalNonCancelledSale > 0
            ? orderLevelDiscount * (line / totalNonCancelledSale)
            : 0;
        return sum + Math.max(0, Math.round(line - share));
      }, 0)
    : Number(order.refundAmount || 0);

  const remainingRefundable = Math.max(
    0,
    Number(order.finalTotal || 0) - alreadyReturnedAmount
  );
  if (remainingRefundable <= 0) return 0;

  const nonCancelledLeft = nonCancelledItems.filter(
    (item) =>
      item.status !== 'Returned' &&
      !returnedItems.some((ret) => String(ret._id) === String(item._id))
  );

  if (nonCancelledLeft.length === 0) {
    return remainingRefundable;
  }

  const itemsSaleSum = returnedItems.reduce(
    (sum, item) => sum + (Number(item.lineTotal) || 0),
    0
  );

  if (totalNonCancelledSale <= 0) return 0;

  const discountRatio =
    orderLevelDiscount * (itemsSaleSum / totalNonCancelledSale);
  const computed = Math.max(0, Math.round(itemsSaleSum - discountRatio));
  return Math.min(remainingRefundable, computed);
};

// --- Process Admin Return Action (approve | reject | complete) ---
export const processAdminReturnAction = async ({
  orderId,
  action,
  adminNote = '',
  itemId = null,
}) => {
  validateObjectId(orderId, 'Order');

  const cleanAction = String(action || '').trim().toLowerCase();
  if (!['approve', 'reject', 'complete'].includes(cleanAction)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.INVALID_RETURN_ACTION);
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }

  const eligibleSourceStatuses =
    cleanAction === 'approve'
      ? ['Return Requested']
      : ['Return Requested', 'Return Approved'];

  const targetItems = order.items.filter((item) => {
    if (itemId && String(item._id) !== String(itemId) && String(item.product) !== String(itemId)) {
      return false;
    }
    return eligibleSourceStatuses.includes(item.status);
  });

  if (targetItems.length === 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_CANNOT_UPDATE);
  }

  const now = new Date();
  const cleanNote = String(adminNote || '').trim();

  if (cleanAction === 'approve') {
    targetItems.forEach((item) => {
      item.status = 'Return Approved';
      item.returnReviewedAt = now;
      if (cleanNote) item.returnAdminNote = cleanNote;
    });
    if (cleanNote) order.returnAdminNote = cleanNote;
    order.returnReviewedAt = now;
    order.returnStatus = computeOrderReturnStatus(order);
    await order.save();

    const updated = await Order.findById(orderId)
      .populate('user', 'name email phone walletBalance')
      .lean();
    return {
      order: updated,
      message: ORDER_MESSAGES.RETURN_APPROVED,
    };
  }

  if (cleanAction === 'reject') {
    const finalNote = cleanNote || 'Return request declined after review';
    targetItems.forEach((item) => {
      item.status = 'Return Rejected';
      item.returnReviewedAt = now;
      item.returnAdminNote = finalNote;
    });
    order.returnAdminNote = finalNote;
    order.returnReviewedAt = now;
    order.returnStatus = computeOrderReturnStatus(order);
    await order.save();

    const updated = await Order.findById(orderId)
      .populate('user', 'name email phone walletBalance')
      .lean();
    return {
      order: updated,
      message: ORDER_MESSAGES.RETURN_REJECTED,
    };
  }

  // cleanAction === 'complete': snapshot + remove the buyer's review for
  // each returned product, restore stock, and credit wallet refund if Paid.
  for (const item of targetItems) {
    const removedReview = await removeUserReviewForProduct({
      userId: order.user,
      productId: item.product,
    });
    if (removedReview) {
      item.returnedReview = removedReview;
    }
  }

  await restoreStockForOrderItems(targetItems);

  const refundNow =
    order.paymentStatus === 'Paid' ? calculateRefundAmount(order, targetItems) : 0;

  targetItems.forEach((item) => {
    item.status = 'Returned';
    item.returnedAt = now;
    item.returnReviewedAt = item.returnReviewedAt || now;
    if (cleanNote) item.returnAdminNote = cleanNote;
  });

  if (cleanNote) order.returnAdminNote = cleanNote;
  order.returnReviewedAt = order.returnReviewedAt || now;

  const hasRemainingActive = order.items.some((item) =>
    ['Active', 'Return Requested', 'Return Approved'].includes(item.status)
  );

  if (refundNow > 0) {
    await creditWallet({
      userId: order.user,
      amount: refundNow,
      source: 'ORDER_RETURN',
      description: `Refund for returned order ${order.orderNumber}`,
      orderId: order._id,
    });
    order.refundAmount = Number(order.refundAmount || 0) + refundNow;
    order.refundCredited = true;
    if (!hasRemainingActive) {
      order.paymentStatus = 'Refunded';
    }
  }

  if (!hasRemainingActive) {
    order.status = 'Returned';
    order.returnedAt = now;
  }

  order.returnStatus = computeOrderReturnStatus(order);
  await order.save();

  const updated = await Order.findById(orderId)
    .populate('user', 'name email phone walletBalance')
    .lean();
  return {
    order: updated,
    message: ORDER_MESSAGES.RETURN_COMPLETED,
  };
};
