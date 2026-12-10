// Admin Product Controller: manage catalog products in the admin panel

import asyncHandler from '../../../utils/asyncHandler.js';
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

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getProductById = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Product');
  const product = await getAdminProductById(req.params.id);

  res.status(200).json({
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

  res.status(201).json({
    success: true,
    message: 'Product added to catalog',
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

  res.status(200).json({
    success: true,
    message: 'Product updated successfully',
    product,
  });
});

export const toggleProductStatus = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Product');
  const product = await toggleAdminProductStatus(req.params.id);

  res.status(200).json({
    success: true,
    message: product.isListed
      ? `${product.name} is now Active`
      : `${product.name} moved to Draft / Unlisted`,
    product,
  });
});

// --- Delete Product ---
export const deleteProduct = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Product');
  await softDeleteAdminProduct(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Product deleted from catalog',
  });
});