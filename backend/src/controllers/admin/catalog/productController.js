// Admin Product Controller: manage catalog products in the admin panel

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { PRODUCT_MESSAGES } from '../../../constants/messages.js';
import { validateObjectId } from '../../../validators/authValidator.js';
import {
  createAdminProduct,
  getAdminProductById,
  listAdminProducts,
  softDeleteAdminProduct,
  toggleAdminProductStatus,
  updateAdminProduct,
} from '../../../services/catalog/productService.js';

// --- Get Products ---
export const getProducts = asyncHandler(async (req, res) => {
  const result = await listAdminProducts({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    category: req.query.category,
    stockStatus: req.query.stockStatus,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

export const getProductById = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Product');
  const product = await getAdminProductById(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    product,
  });
});

// --- Create Product ---
export const createProduct = asyncHandler(async (req, res) => {
  const product = await createAdminProduct({
    body: req.body,
    files: req.files || [],
  });

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: PRODUCT_MESSAGES.CREATED,
    product,
  });
});

// --- Update Product ---
export const updateProduct = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Product');
  const product = await updateAdminProduct({
    productId: req.params.id,
    body: req.body,
    files: req.files || [],
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: PRODUCT_MESSAGES.UPDATED,
    product,
  });
});

export const toggleProductStatus = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Product');
  const product = await toggleAdminProductStatus(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: PRODUCT_MESSAGES.statusToggled(product.name, product.isListed),
    product,
  });
});

// --- Delete Product ---
export const deleteProduct = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Product');
  await softDeleteAdminProduct(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: PRODUCT_MESSAGES.DELETED,
  });
});