// Admin Category Controller: manage product categories in the admin panel

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { CATEGORY_MESSAGES } from '../../../constants/messages.js';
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

  res.status(HTTP_STATUS.OK).json({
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

  res.status(HTTP_STATUS.OK).json({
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

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: CATEGORY_MESSAGES.CREATED,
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

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CATEGORY_MESSAGES.UPDATED,
    category,
  });
});

export const toggleCategoryStatus = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  const category = await toggleAdminCategoryStatus(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CATEGORY_MESSAGES.statusToggled(category.name, category.isListed),
    category,
  });
});

export const toggleCategoryBlock = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  const category = await toggleAdminCategoryBlock(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CATEGORY_MESSAGES.blockToggled(category.name, category.isBlocked),
    category,
  });
});

// --- Delete Category ---
export const deleteCategory = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Category');
  await softDeleteAdminCategory(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CATEGORY_MESSAGES.DELETED,
  });
});