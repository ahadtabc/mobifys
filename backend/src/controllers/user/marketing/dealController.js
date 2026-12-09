import asyncHandler from '../../../utils/asyncHandler.js';
import { listPublicDeals } from '../../../services/marketing/dealService.js';

export const getPublicDeals = asyncHandler(async (req, res) => {
  const deals = await listPublicDeals();
  res.status(200).json({ success: true, deals });
});
