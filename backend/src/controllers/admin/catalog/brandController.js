// Admin Brand Controller: manage product brands in the admin panel

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { BRAND_MESSAGES } from '../../../constants/messages.js';
import { validateObjectId } from '../../../validators/authValidator.js';
import {
  createAdminBrand,
  getAdminBrandDetails,
  listAdminBrands,
  softDeleteAdminBrand,
  toggleAdminBrandBlock,
  toggleAdminBrandStatus,
  updateAdminBrand,
} from '../../../services/catalog/brandService.js';

// --- Get Brands ---
export const getBrands = asyncHandler(async (req, res) => {
  const result = await listAdminBrands({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status,
    category: req.query.category,
    sort: req.query.sort,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

export const getBrandById = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Brand');
  const result = await getAdminBrandDetails({
    brandId: req.params.id,
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Create Brand ---
export const createBrand = asyncHandler(async (req, res) => {
  const brand = await createAdminBrand({
    body: req.body,
    file: req.file,
  });

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: BRAND_MESSAGES.CREATED,
    brand,
  });
});

// --- Update Brand ---
export const updateBrand = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Brand');
  const brand = await updateAdminBrand({
    brandId: req.params.id,
    body: req.body,
    file: req.file,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: BRAND_MESSAGES.UPDATED,
    brand,
  });
});

export const toggleBrandStatus = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Brand');
  const brand = await toggleAdminBrandStatus(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: BRAND_MESSAGES.statusToggled(brand.name, brand.isListed),
    brand,
  });
});

export const toggleBrandBlock = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Brand');
  const brand = await toggleAdminBrandBlock(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: BRAND_MESSAGES.blockToggled(brand.name, brand.isBlocked),
    brand,
  });
});

// --- Delete Brand ---
export const deleteBrand = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'Brand');
  await softDeleteAdminBrand(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: BRAND_MESSAGES.DELETED,
  });
});
