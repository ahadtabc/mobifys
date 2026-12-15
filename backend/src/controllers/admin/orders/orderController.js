// Admin Order Controller: list, inspect, and update customer order statuses

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { ORDER_MESSAGES } from '../../../constants/messages.js';
import {
  getAdminOrderById,
  listAdminOrders,
  updateAdminOrderStatus,
} from '../../../services/orders/adminOrderService.js';

// --- List Orders ---
export const getAdminOrders = asyncHandler(async (req, res) => {
  const result = await listAdminOrders({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status,
    sort: req.query.sort,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Get Order Detail ---
export const getAdminOrderDetails = asyncHandler(async (req, res) => {
  const order = await getAdminOrderById(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    order,
  });
});

// --- Update Order Status ---
export const changeAdminOrderStatus = asyncHandler(async (req, res) => {
  const order = await updateAdminOrderStatus({
    orderId: req.params.id,
    status: req.body?.status,
    reason: req.body?.reason,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: ORDER_MESSAGES.STATUS_UPDATED,
    order,
  });
});