import asyncHandler from '../../../utils/asyncHandler.js';
import { listStorefrontCategories } from '../../../services/catalog/categoryService.js';

export const getStorefrontCategories = asyncHandler(async (req, res) => {
  const categories = await listStorefrontCategories();
  res.status(200).json({
    success: true,
    categories,
  });
});
