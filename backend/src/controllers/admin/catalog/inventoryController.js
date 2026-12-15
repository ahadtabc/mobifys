// Admin Inventory Controller: view and adjust product/variant stock levels

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { INVENTORY_MESSAGES } from '../../../constants/messages.js';
import {
  listInventory,
  updateInventoryStock,
} from '../../../services/catalog/inventoryService.js';

// --- Get Inventory List ---
export const getInventory = asyncHandler(async (req, res) => {
  const result = await listInventory({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    stockFilter: req.query.stockFilter,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Update Stock ---
export const patchInventoryStock = asyncHandler(async (req, res) => {
  const product = await updateInventoryStock({
    productId: req.params.productId,
    variantId: req.body?.variantId || null,
    stock: req.body?.stock,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: INVENTORY_MESSAGES.STOCK_UPDATED,
    product,
  });
});