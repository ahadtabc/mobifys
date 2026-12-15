// Order Controller: place orders and retrieve user order history

import { ORDER_MESSAGES } from '../../../constants/messages.js';
import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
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

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: ORDER_MESSAGES.PLACED,
    ...result,
  });
});

// --- List Orders ---
export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await listUserOrders(req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    orders,
  });
});
