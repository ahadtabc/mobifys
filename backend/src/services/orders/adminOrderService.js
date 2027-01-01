// Admin Order Service: list, filter, sort, inspect, and update customer orders

import Order from '../../models/Order.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { creditWallet } from '../account/walletService.js';
import { decrementOrderCouponAndOfferUsage } from '../shopping/orderHelpers.js';
import {
  recalculateOrderTotalsAfterItemCancel,
  restoreStockForOrderItems,
} from '../shopping/orderService.js';
import {
  buildPaginationMeta,
  buildSearchRegex,
  parsePagination,
} from '../../utils/queryHelpers.js';

export const ADMIN_ALLOWED_ORDER_STATUSES = [
  'Pending',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const FULFILLMENT_STATUS_SEQUENCE = [
  'Pending',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

const normalizeFulfillmentStep = (rawStatus) => {
  const clean = String(rawStatus || '').trim();
  if (clean === 'Placed' || clean === 'Confirmed') return 'Pending';
  return clean;
};

const isForwardStatusTransition = (currentStatus, nextStatus) => {
  const currentIdx = FULFILLMENT_STATUS_SEQUENCE.indexOf(
    normalizeFulfillmentStep(currentStatus)
  );
  const nextIdx = FULFILLMENT_STATUS_SEQUENCE.indexOf(
    normalizeFulfillmentStep(nextStatus)
  );
  if (currentIdx === -1 || nextIdx === -1) return false;
  return nextIdx > currentIdx;
};

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  'amount-high': { finalTotal: -1, createdAt: -1 },
  'amount-low': { finalTotal: 1, createdAt: -1 },
};

// --- Filter Builder ---
const buildAdminOrderFilter = async ({ search = '', status = '', orderType = '' }) => {
  const filter = {};

  const cleanStatus = String(status || '').trim();
  if (cleanStatus && cleanStatus !== 'All') {
    filter.status = cleanStatus;
  }

  const cleanOrderType = String(orderType || '').trim().toLowerCase();
  if (cleanOrderType === 'multi') {
    filter['items.1'] = { $exists: true };
  } else if (cleanOrderType === 'single') {
    filter['items.1'] = { $exists: false };
  }

  const searchRegex = buildSearchRegex(search);
  if (searchRegex) {
    const matchedUsers = await User.find({
      $or: [{ name: searchRegex }, { email: searchRegex }, { phone: searchRegex }],
    })
      .select('_id')
      .lean();

    const userIds = matchedUsers.map((u) => u._id);

    filter.$or = [
      { orderNumber: searchRegex },
      { 'shippingAddress.recipientName': searchRegex },
      { 'shippingAddress.phone': searchRegex },
      { 'shippingAddress.city': searchRegex },
      ...(userIds.length > 0 ? [{ user: { $in: userIds } }] : []),
    ];
  }

  return filter;
};

// --- List All Orders (Descending by Date by default) ---
export const listAdminOrders = async ({
  page = 1,
  limit = 10,
  search = '',
  status = '',
  orderType = '',
  sort = 'newest',
}) => {
  const filter = await buildAdminOrderFilter({ search, status, orderType });
  const { page: currentPage, limit: perPage, skip } = parsePagination(page, limit, 50);
  const sortQuery = SORT_MAP[sort] || SORT_MAP.newest;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email phone profileImage')
      .sort(sortQuery)
      .skip(skip)
      .limit(perPage)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: buildPaginationMeta(total, currentPage, perPage),
  };
};

// --- Get Single Order Details ---
export const getAdminOrderById = async (orderId) => {
  validateObjectId(orderId, 'Order');
  const order = await Order.findById(orderId)
    .populate('user', 'name email phone profileImage')
    .lean();

  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  return order;
};

// --- Update Order Status (Whole Order or Selected Items Separately) ---
export const updateAdminOrderStatus = async ({
  orderId,
  status,
  reason = '',
  itemIds = null,
  scope = '',
}) => {
  validateObjectId(orderId, 'Order');

  const nextStatus = String(status || '').trim();
  if (!ADMIN_ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.INVALID_STATUS);
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }

  if (['Cancelled', 'Returned', 'Delivered'].includes(order.status)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.INVALID_STATUS_TRANSITION
    );
  }

  const activeItems = order.items.filter((item) => item.status !== 'Cancelled');
  const requestedIds = Array.isArray(itemIds)
    ? itemIds.map((val) => String(val)).filter(Boolean)
    : [];
  const hasScopedSelection = requestedIds.length > 0;
  const cleanScope = String(scope || '').trim().toLowerCase();
  const isItemScoped =
    cleanScope === 'items' || (cleanScope !== 'order' && hasScopedSelection);

  if (isItemScoped) {
    if (!hasScopedSelection) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.ITEM_NOT_FOUND);
    }

    const targetItems = activeItems.filter(
      (item) =>
        requestedIds.includes(String(item._id)) ||
        requestedIds.includes(String(item.product))
    );

    if (targetItems.length === 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.ITEM_NOT_FOUND);
    }

    const now = new Date();

    if (nextStatus === 'Cancelled') {
      if (order.stockDeducted !== false) {
        await restoreStockForOrderItems(targetItems);
      }

      const cleanReason = String(reason || '').trim() || 'Cancelled by Admin';
      targetItems.forEach((item) => {
        item.status = 'Cancelled';
        item.cancellationReason = cleanReason;
        item.cancelledAt = now;
      });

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
            description: `Refund for admin-cancelled item(s) in ${order.orderNumber}`,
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
      return Order.findById(orderId).populate('user', 'name email phone profileImage').lean();
    }

    // Forward-only: prevent backward or same-status transitions on branched items
    const hasInvalidTransition = targetItems.some((item) => {
      const currentItemStatus = item.fulfillmentStatus || order.status;
      return !isForwardStatusTransition(currentItemStatus, nextStatus);
    });
    if (hasInvalidTransition) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        ORDER_MESSAGES.INVALID_STATUS_TRANSITION
      );
    }

    // Update each selected product's fulfillmentStatus independently of order.status
    targetItems.forEach((item) => {
      item.fulfillmentStatus = nextStatus;
    });

    await order.save();
    return Order.findById(orderId).populate('user', 'name email phone profileImage').lean();
  }

  const now = new Date();

  if (nextStatus === 'Cancelled') {
    if (order.stockDeducted !== false) {
      await restoreStockForOrderItems(activeItems);
      await decrementOrderCouponAndOfferUsage(order);
    }

    const cleanReason = String(reason || '').trim() || 'Cancelled by Admin';
    activeItems.forEach((item) => {
      item.status = 'Cancelled';
      item.cancellationReason = cleanReason;
      item.cancelledAt = now;
    });

    order.status = 'Cancelled';
    order.cancellationReason = cleanReason;
    order.cancelledAt = now;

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
          description: `Refund for admin-cancelled order ${order.orderNumber}`,
          orderId: order._id,
        });
        order.refundAmount = Number(order.refundAmount || 0) + refundNow;
        order.refundCredited = true;
        order.paymentStatus = 'Refunded';
      }
    }

    await order.save();
    return Order.findById(orderId).populate('user', 'name email phone profileImage').lean();
  }

  const previousOrderStatus = order.status;
  if (!isForwardStatusTransition(previousOrderStatus, nextStatus)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.INVALID_STATUS_TRANSITION
    );
  }

  order.status = nextStatus;

  activeItems.forEach((item) => {
    if (nextStatus === 'Delivered') {
      item.fulfillmentStatus = 'Delivered';
    } else if (!item.fulfillmentStatus || item.fulfillmentStatus === previousOrderStatus) {
      item.fulfillmentStatus = null;
    }
  });

  if (order.status === 'Packed' && !order.packedAt) {
    order.packedAt = now;
  }

  if (order.status === 'Delivered') {
    order.deliveredAt = now;
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'Paid';
    }
  }

  await order.save();

  return Order.findById(orderId).populate('user', 'name email phone profileImage').lean();
};

// --- Cancel Entire Order or Selected Items (Admin) ---
export const cancelAdminOrder = async ({ orderId, reason = '', itemIds = null }) =>
  updateAdminOrderStatus({
    orderId,
    status: 'Cancelled',
    reason,
    itemIds,
  });

// --- Cancel Single Order Item (Admin) ---
export const cancelAdminOrderItem = async ({ orderId, itemId, reason = '' }) => {
  validateObjectId(orderId, 'Order');

  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }

  if (['Cancelled', 'Returned', 'Delivered'].includes(order.status)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.CANNOT_CANCEL);
  }

  const targetItem = order.items.find(
    (item) =>
      String(item._id) === String(itemId) ||
      String(item.product) === String(itemId)
  );
  if (!targetItem) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.ITEM_NOT_FOUND);
  }
  if (targetItem.status === 'Cancelled') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.ITEM_ALREADY_CANCELLED);
  }

  const cleanReason = String(reason || '').trim() || 'Cancelled by Admin';
  const now = new Date();

  await restoreStockForOrderItems([targetItem]);

  targetItem.status = 'Cancelled';
  targetItem.cancellationReason = cleanReason;
  targetItem.cancelledAt = now;

  const remainingActive = order.items.filter((item) => item.status !== 'Cancelled');
  if (remainingActive.length === 0) {
    order.status = 'Cancelled';
    order.cancellationReason = cleanReason;
    order.cancelledAt = now;
  } else {
    recalculateOrderTotalsAfterItemCancel(order, remainingActive);
  }

  await order.save();

  return Order.findById(orderId).populate('user', 'name email phone profileImage').lean();
};