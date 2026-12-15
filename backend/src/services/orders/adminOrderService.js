// Admin Order Service: list, filter, sort, inspect, and update customer orders

import Order from '../../models/Order.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { restoreStockForOrderItems } from '../shopping/orderService.js';

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const ADMIN_ALLOWED_ORDER_STATUSES = [
  'Pending',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  'amount-high': { finalTotal: -1, createdAt: -1 },
  'amount-low': { finalTotal: 1, createdAt: -1 },
};

// --- List All Orders (Descending by Date by default) ---
export const listAdminOrders = async ({
  page = 1,
  limit = 10,
  search = '',
  status = '',
  sort = 'newest',
}) => {
  const filter = {};

  const cleanStatus = String(status || '').trim();
  if (cleanStatus && cleanStatus !== 'All') {
    filter.status = cleanStatus;
  }

  const cleanSearch = String(search || '').trim();
  if (cleanSearch) {
    const regex = new RegExp(escapeRegex(cleanSearch), 'i');
    const matchedUsers = await User.find({
      $or: [{ name: regex }, { email: regex }, { phone: regex }],
    })
      .select('_id')
      .lean();

    const userIds = matchedUsers.map((u) => u._id);

    filter.$or = [
      { orderNumber: regex },
      { 'shippingAddress.recipientName': regex },
      { 'shippingAddress.phone': regex },
      { 'shippingAddress.city': regex },
      ...(userIds.length > 0 ? [{ user: { $in: userIds } }] : []),
    ];
  }

  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const perPage = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (currentPage - 1) * perPage;
  const sortQuery = SORT_MAP[sort] || SORT_MAP.newest;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email phone')
      .sort(sortQuery)
      .skip(skip)
      .limit(perPage)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: {
      total,
      page: currentPage,
      limit: perPage,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    },
  };
};

// --- Get Single Order Details ---
export const getAdminOrderById = async (orderId) => {
  validateObjectId(orderId, 'Order');
  const order = await Order.findById(orderId)
    .populate('user', 'name email phone')
    .lean();

  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  return order;
};

// --- Update Order Status ---
export const updateAdminOrderStatus = async ({ orderId, status, reason = '' }) => {
  validateObjectId(orderId, 'Order');

  const nextStatus = String(status || '').trim();
  if (!ADMIN_ALLOWED_ORDER_STATUSES.includes(nextStatus)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.INVALID_STATUS);
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }

  if (order.status === nextStatus) {
    return Order.findById(orderId).populate('user', 'name email phone').lean();
  }

  if (['Cancelled', 'Returned', 'Delivered'].includes(order.status)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.INVALID_STATUS_TRANSITION
    );
  }

  const now = new Date();

  if (nextStatus === 'Cancelled') {
    const activeItems = order.items.filter((item) => item.status !== 'Cancelled');
    await restoreStockForOrderItems(activeItems);

    const cleanReason = String(reason || '').trim() || 'Cancelled by Admin';
    order.items.forEach((item) => {
      if (item.status !== 'Cancelled') {
        item.status = 'Cancelled';
        item.cancellationReason = cleanReason;
        item.cancelledAt = now;
      }
    });
    order.cancellationReason = cleanReason;
    order.cancelledAt = now;
  }

  if (nextStatus === 'Delivered') {
    order.deliveredAt = now;
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'Paid';
    }
  }

  order.status = nextStatus;
  await order.save();

  return Order.findById(orderId).populate('user', 'name email phone').lean();
};