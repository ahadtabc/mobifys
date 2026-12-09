import asyncHandler from '../../../utils/asyncHandler.js';
import {
  cancelUserOrderOrItem,
  getUserOrderByOrderId,
  listUserOrders,
  placeCodOrder,
  requestUserOrderReturn,
} from '../../../services/shopping/orderService.js';

export const createOrder = asyncHandler(async (req, res) => {
  const { addressId, couponCode, includeTax } = req.body;
  const order = await placeCodOrder({
    user: req.user,
    addressId,
    couponCode,
    includeTax,
  });

  res.status(201).json({
    success: true,
    message: 'Order placed successfully!',
    order,
  });
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const result = await listUserOrders({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getMyOrderDetails = asyncHandler(async (req, res) => {
  const order = await getUserOrderByOrderId({
    userId: req.user._id,
    orderId: req.params.orderId,
  });

  res.status(200).json({
    success: true,
    order,
  });
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await cancelUserOrderOrItem({
    userId: req.user._id,
    orderId: req.params.orderId,
    itemId: req.body?.itemId || null,
    reason: req.body?.reason || '',
  });

  res.status(200).json({
    success: true,
    message: req.body?.itemId ? 'Item cancelled and stock restored' : 'Order cancelled successfully',
    order,
  });
});

export const returnOrder = asyncHandler(async (req, res) => {
  const order = await requestUserOrderReturn({
    userId: req.user._id,
    orderId: req.params.orderId,
    itemId: req.body?.itemId || null,
    reason: req.body?.reason || '',
  });

  res.status(200).json({
    success: true,
    message: 'Return request submitted successfully',
    order,
  });
});