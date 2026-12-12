// Order Controller: place orders and retrieve user order history

import asyncHandler from '../../../utils/asyncHandler.js';
import {
  listUserOrders,
  placeUserOrder,
} from '../../../services/shopping/orderService.js';

// --- Place Order ---
export const createOrder = asyncHandler(async (req, res) => {
  const result = await placeUserOrder({
    userId: req.user._id,
    addressId: req.body.addressId,
    couponCode: req.body.couponCode,
    paymentMethod: req.body.paymentMethod,
  });

  res.status(201).json({
    success: true,
    message: 'Order placed successfully',
    ...result,
  });
});

// --- List Orders ---
export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await listUserOrders(req.user._id);

  res.status(200).json({
    success: true,
    orders,
  });
});
