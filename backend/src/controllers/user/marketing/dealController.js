// Public Deals: fetch active promotional storefront deals

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { listPublicDeals } from '../../../services/marketing/dealService.js';

// --- Get Deals ---
export const getPublicDeals = asyncHandler(async (req, res) => {
  const deals = await listPublicDeals();
  res.status(HTTP_STATUS.OK).json({ success: true, deals });
});
