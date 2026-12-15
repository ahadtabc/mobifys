// Admin Deal Controller: manage Deal of the Day offers

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { DEAL_MESSAGES } from '../../../constants/messages.js';
import {
  createAdminDeal,
  deleteAdminDeal,
  listAdminDeals,
  toggleAdminDealStatus,
  updateAdminDeal,
} from '../../../services/marketing/dealService.js';

// --- Get Deals ---
export const getDeals = asyncHandler(async (req, res) => {
  const deals = await listAdminDeals();
  res.status(HTTP_STATUS.OK).json({ success: true, deals });
});

// --- Create Deal ---
export const createDeal = asyncHandler(async (req, res) => {
  const deal = await createAdminDeal(req.body);
  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: DEAL_MESSAGES.CREATED,
    deal,
  });
});

// --- Update Deal ---
export const updateDeal = asyncHandler(async (req, res) => {
  const deal = await updateAdminDeal(req.params.id, req.body);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: DEAL_MESSAGES.UPDATED,
    deal,
  });
});

export const toggleDealStatus = asyncHandler(async (req, res) => {
  const deal = await toggleAdminDealStatus(req.params.id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: deal.isActive ? DEAL_MESSAGES.ACTIVATED : DEAL_MESSAGES.PAUSED,
    deal,
  });
});

// --- Delete Deal ---
export const deleteDeal = asyncHandler(async (req, res) => {
  await deleteAdminDeal(req.params.id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: DEAL_MESSAGES.DELETED,
  });
});
