import asyncHandler from '../../../utils/asyncHandler.js';
import {
  listAdminInventory,
  updateInventoryStock,
} from '../../../services/catalog/inventoryService.js';

export const getInventory = asyncHandler(async (req, res) => {
  const result = await listAdminInventory({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    category: req.query.category,
    stockStatus: req.query.stockStatus,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const patchInventoryStock = asyncHandler(async (req, res) => {
  const updated = await updateInventoryStock({
    productId: req.body.productId,
    variantId: req.body.variantId || null,
    stock: req.body.stock,
  });

  res.status(200).json({
    success: true,
    message: 'Stock quantity updated',
    updated,
  });
});