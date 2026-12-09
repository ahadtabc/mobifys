import asyncHandler from '../../../utils/asyncHandler.js';
import {
  getAdminOrderDetails,
  listAdminOrders,
  updateAdminOrderStatus,
} from '../../../services/shopping/orderService.js';

export const getOrders = asyncHandler(async (req, res) => {
  const result = await listAdminOrders({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status,
    sort: req.query.sort,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getOrderDetails = asyncHandler(async (req, res) => {
  const order = await getAdminOrderDetails(req.params.orderId);
  res.status(200).json({
    success: true,
    order,
  });
});

export const changeOrderStatus = asyncHandler(async (req, res) => {
  const order = await updateAdminOrderStatus({
    orderId: req.params.orderId,
    status: req.body.status,
    note: req.body.note,
  });

  res.status(200).json({
    success: true,
    message: `Order status updated to ${order.orderStatus}`,
    order,
  });
});