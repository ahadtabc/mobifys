// Public Deals: fetch active promotional storefront deals

import asyncHandler from '../../../utils/asyncHandler.js';
import { listPublicDeals } from '../../../services/marketing/dealService.js';

// --- Get Deals ---
export const getPublicDeals = asyncHandler(async (req, res) => {
  const deals = await listPublicDeals();
  res.status(200).json({ success: true, deals });
});
