// Admin Return Controller: list return requests and process approve, decline, or complete actions

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import {
  listAdminReturns,
  processAdminReturnAction,
} from '../../../services/orders/adminReturnService.js';

// --- List Return Requests ---
export const getAdminReturns = asyncHandler(async (req, res) => {
  const result = await listAdminReturns({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Update Return Request (approve | reject | complete) ---
export const updateAdminReturnStatus = asyncHandler(async (req, res) => {
  const result = await processAdminReturnAction({
    orderId: req.params.id,
    action: req.body?.action,
    adminNote: req.body?.adminNote,
    itemId: req.body?.itemId,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});
