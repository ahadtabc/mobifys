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
import { subscribeCatalogEvents } from '../../../utils/catalogEvents.js';
import {
  getScopeConfig,
  verifyAccessToken,
} from '../../../services/auth/tokenService.js';

// --- Live Catalog Events (SSE) ---
export const streamCatalogEvents = (req, res) => {
  subscribeCatalogEvents(req, res);
};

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
  // Optional viewer identity (public route): used only to report review
  // eligibility for the signed-in buyer, never to gate the catalog itself.
  let viewerUserId = null;
  try {
    const { accessCookieName } = getScopeConfig('user');
    const token = req.cookies?.[accessCookieName];
    if (token) {
      viewerUserId = verifyAccessToken(token, 'user').userId;
    }
  } catch {
    viewerUserId = null;
  }

  const { product, relatedProducts, coupons, reviewAccess } =
    await getStorefrontProductDetails(req.params.idOrSlug, viewerUserId);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    product,
    relatedProducts,
    coupons,
    reviewAccess,
  });
});

// --- Product Reviews ---
export const postProductReview = asyncHandler(async (req, res) => {
  let keepImages = null;
  if (typeof req.body.keepImages === 'string') {
    try {
      const parsed = JSON.parse(req.body.keepImages);
      if (Array.isArray(parsed)) keepImages = parsed;
    } catch {
      keepImages = null;
    }
  }

  const product = await addStorefrontProductReview({
    idOrSlug: req.params.idOrSlug,
    user: req.user,
    rating: req.body.rating,
    comment: req.body.comment,
    files: req.files || [],
    keepImages,
  });

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: PRODUCT_MESSAGES.REVIEW_SUBMITTED,
    product,
  });
});
