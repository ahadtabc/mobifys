// Admin Category Controller: manage product categories in the admin panel

import asyncHandler from '../../../utils/asyncHandler.js';
import { validateObjectId } from '../../../validators/authValidator.js';
import {
  createAdminCategory,
  getAdminCategoryDetails,
  listAdminCategories,
  softDeleteAdminCategory,
  toggleAdminCategoryBlock,
  toggleAdminCategoryStatus,
  updateAdminCategory,
} from '../../../services/catalog/categoryService.js';

// --- Get Categories ---
export const getCategories = asyncHandler(async (req, res) => {
  const result = await listAdminCategories({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getCategoryById = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  const result = await getAdminCategoryDetails({
    categoryId: req.params.id,
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    stock: req.query.stock,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

// --- Create Category ---
export const createCategory = asyncHandler(async (req, res) => {
  const category = await createAdminCategory({
    body: req.body,
    file: req.file,
  });

  res.status(201).json({
    success: true,
    message: 'Category created successfully',
    category,
  });
});

// --- Update Category ---
export const updateCategory = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  const category = await updateAdminCategory({
    categoryId: req.params.id,
    body: req.body,
    file: req.file,
  });

  res.status(200).json({
    success: true,
    message: 'Category updated successfully',
    category,
  });
});

export const toggleCategoryStatus = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  const category = await toggleAdminCategoryStatus(req.params.id);

  res.status(200).json({
    success: true,
    message: category.isListed
      ? `${category.name} is now Active`
      : `${category.name} is now Inactive`,
    category,
  });
});

export const toggleCategoryBlock = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  const category = await toggleAdminCategoryBlock(req.params.id);

  res.status(200).json({
    success: true,
    message: category.isBlocked
      ? `${category.name} has been blocked`
      : `${category.name} has been unblocked`,
    category,
  });
});

// --- Delete Category ---
export const deleteCategory = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  await softDeleteAdminCategory(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Category deleted successfully',
  });
});