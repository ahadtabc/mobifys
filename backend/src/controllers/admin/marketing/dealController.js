// Admin Deal Controller: manage Deal of the Day offers

import asyncHandler from '../../../utils/asyncHandler.js';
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
  res.status(200).json({ success: true, deals });
});

// --- Create Deal ---
export const createDeal = asyncHandler(async (req, res) => {
  const deal = await createAdminDeal(req.body);
  res.status(201).json({
    success: true,
    message: 'Deal of the Day created successfully',
    deal,
  });
});

// --- Update Deal ---
export const updateDeal = asyncHandler(async (req, res) => {
  const deal = await updateAdminDeal(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Deal of the Day updated successfully',
    deal,
  });
});

export const toggleDealStatus = asyncHandler(async (req, res) => {
  const deal = await toggleAdminDealStatus(req.params.id);
  res.status(200).json({
    success: true,
    message: deal.isActive ? 'Deal activated' : 'Deal paused',
    deal,
  });
});

// --- Delete Deal ---
export const deleteDeal = asyncHandler(async (req, res) => {
  await deleteAdminDeal(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Deal deleted successfully',
  });
});
