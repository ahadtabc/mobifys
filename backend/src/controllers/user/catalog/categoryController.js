// Storefront Categories: fetch public catalog product categories

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { listStorefrontCategories } from '../../../services/catalog/categoryService.js';

// --- Get Categories ---
export const getStorefrontCategories = asyncHandler(async (req, res) => {
  const categories = await listStorefrontCategories();
  res.status(HTTP_STATUS.OK).json({
    success: true,
    categories,
  });
});
