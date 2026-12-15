// Storefront Catalog: browse products, filters, details, and reviews

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { PRODUCT_MESSAGES } from '../../../constants/messages.js';
import {
  getStorefrontFilterMetadata,
  getStorefrontProductDetails,
  listStorefrontProducts,
  addStorefrontProductReview,
} from '../../../services/catalog/storeProductService.js';

// --- Catalog Read ---
export const getCatalogProducts = asyncHandler(async (req, res) => {
  const result = await listStorefrontProducts({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    category: req.query.category,
    brand: req.query.brand,
    tier: req.query.tier,
    minPrice: req.query.minPrice,
    maxPrice: req.query.maxPrice,
    sort: req.query.sort,
    featuredOnly: req.query.featured,
    ids: req.query.ids,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

export const getCatalogFilters = asyncHandler(async (req, res) => {
  const metadata = await getStorefrontFilterMetadata();

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...metadata,
  });
});

export const getCatalogProductBySlugOrId = asyncHandler(async (req, res) => {
  const { product, relatedProducts, coupons } =
    await getStorefrontProductDetails(req.params.idOrSlug);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    product,
    relatedProducts,
    coupons,
  });
});

// --- Product Reviews ---
export const postProductReview = asyncHandler(async (req, res) => {
  const product = await addStorefrontProductReview({
    idOrSlug: req.params.idOrSlug,
    user: req.user,
    rating: req.body.rating,
    comment: req.body.comment,
  });

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: PRODUCT_MESSAGES.REVIEW_SUBMITTED,
    product,
  });
});
