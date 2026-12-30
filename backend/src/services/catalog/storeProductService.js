
// Storefront Product Service: browse, filter, inspect and review products

import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import Category from '../../models/Category.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { PRODUCT_MESSAGES, REVIEW_MESSAGES } from '../../constants/messages.js';
import { getAvailableCouponsForProduct } from '../shopping/couponService.js';
import {
  attachVariantsToProduct,
  attachVariantsToProducts,
  findProductIdsByTier,
} from './variantService.js';
import {
  hasDeliveredOrderItem,
  recalculateProductRatingStats,
} from './reviewService.js';
import { escapeRegex, parsePagination } from '../../utils/queryHelpers.js';
import { uploadToR2 } from '../common/r2Service.js';
import {
  getOrSetCache,
  invalidateStorefrontCatalogCache,
} from '../../utils/memoryCache.js';

// Offer Service
import {
  applyOfferDiscountToPrice,
  getActiveOffersMap,
  resolveBestOfferForProduct,
} from '../marketing/offerService.js';

const STOREFRONT_PRODUCT_CARD_PROJECTION =
  '-reviews -tierDescriptions -description';

// --- Helpers ---

const SORT_MAP = {
  featured: { isFeatured: -1, createdAt: -1 },
  latest: { createdAt: -1 },
  price_asc: { salePrice: 1, createdAt: -1 },
  price_desc: { salePrice: -1, createdAt: -1 },
  name_asc: { name: 1, createdAt: -1 },
  name_desc: { name: -1, createdAt: -1 },
};

// --- Attach Best Offer to Product ---

const attachBestOfferToProduct = (product, offersMap) => {
  if (!product) return product;

  const bestOffer = resolveBestOfferForProduct(product, offersMap);

  if (!bestOffer) return product;

  const { effectivePrice, offerDiscount, appliedOffer } =
    applyOfferDiscountToPrice(product.salePrice, bestOffer);

  const regularPrice = Number(product.regularPrice || 0);

  const effectiveDiscountPct =
    regularPrice > 0
      ? Math.max(
          0,
          Math.round(
            ((regularPrice - effectivePrice) / regularPrice) * 100
          )
        )
      : product.discountPercentage;

  return {
    ...product,
    originalSalePrice: product.salePrice,
    salePrice: effectivePrice,
    offerDiscount,
    appliedOffer,
    discountPercentage: effectiveDiscountPct,
  };
};

// --- Active Categories ---

const getActiveCategoryIds = () =>
  getOrSetCache('storefront:active-categories', 60000, () =>
    Category.find({
      isDeleted: false,
      isListed: true,
      isBlocked: { $ne: true },
    })
      .select('_id name slug image description')
      .sort({ createdAt: 1 })
      .lean()
  );

// --- Resolve Category Filter IDs ---

const resolveCategoryFilterIds = (category, activeCategories) => {
  const activeCategoryMap = new Map(
    activeCategories.map((c) => [c._id.toString(), c])
  );

  const activeSlugMap = new Map(
    activeCategories.map((c) => [c.slug.toLowerCase(), c._id])
  );

  const tokens = String(category)
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  return tokens
    .map((token) => {
      if (
        mongoose.Types.ObjectId.isValid(token) &&
        activeCategoryMap.has(token)
      ) {
        return new mongoose.Types.ObjectId(token);
      }

      return activeSlugMap.get(token) || null;
    })
    .filter(Boolean);
};

// --- Build Price Range Filter ---

const buildPriceRangeFilter = (minPrice, maxPrice) => {
  const parsedMin =
    minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;

  const parsedMax =
    maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;

  const hasMin =
    parsedMin !== null && Number.isFinite(parsedMin) && parsedMin >= 0;

  const hasMax =
    parsedMax !== null && Number.isFinite(parsedMax) && parsedMax >= 0;

  if (!hasMin && !hasMax) return null;

  const range = {};

  if (hasMin) range.$gte = parsedMin;
  if (hasMax) range.$lte = parsedMax;

  return range;
};

// --- Build Storefront Product Query ---

const buildStorefrontProductQuery = async (
  {
    search = '',
    category = '',
    brand = '',
    tier = '',
    minPrice,
    maxPrice,
    featuredOnly = false,
    ids = '',
  },
  activeCategories
) => {
  const activeIds = activeCategories.map((c) => c._id);

  const query = {
    isDeleted: false,
    isListed: true,
    category: { $in: activeIds },
  };

  if (featuredOnly === true || featuredOnly === 'true') {
    query.isFeatured = true;
  }

  if (ids !== undefined && ids !== '') {
    const rawIds = Array.isArray(ids) ? ids : String(ids).split(',');

    const validIds = [...new Set(rawIds.map((id) => String(id).trim()))]
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .slice(0, 24)
      .map((id) => new mongoose.Types.ObjectId(id));

    query._id = { $in: validIds };
  }

  if (category && category !== 'all') {
    query.category = {
      $in: resolveCategoryFilterIds(category, activeCategories),
    };
  }

  if (brand && brand !== 'all') {
    const brandList = String(brand)
      .split(',')
      .map((b) => b.trim())
      .filter(Boolean);

    if (brandList.length > 0) {
      query.brand = {
        $in: brandList.map(
          (b) => new RegExp(`^${escapeRegex(b)}$`, 'i')
        ),
      };
    }
  }

  if (tier && tier !== 'all') {
    const matchingProductIds = await findProductIdsByTier(tier);

    const tierRegex = {
      $regex: `^${escapeRegex(String(tier).trim())}$`,
      $options: 'i',
    };

    query.$and = [
      ...(query.$and || []),
      {
        $or: [
          { _id: { $in: matchingProductIds } },
          { 'variants.tier': tierRegex },
        ],
      },
    ];
  }

  const priceRange = buildPriceRangeFilter(minPrice, maxPrice);

  if (priceRange) {
    query.salePrice = priceRange;
  }

  const cleanSearch =
    typeof search === 'string' ? search.trim() : '';

  if (cleanSearch) {
    const regex = {
      $regex: escapeRegex(cleanSearch),
      $options: 'i',
    };

    query.$or = [
      { name: regex },
      { brand: regex },
      { description: regex },
      { highlights: regex },
      { sku: regex },
    ];
  }

  return query;
};

// --- List Products ---

export const listStorefrontProducts = async ({
  page = 1,
  limit = 9,
  search = '',
  category = '',
  brand = '',
  tier = '',
  minPrice,
  maxPrice,
  sort = 'featured',
  featuredOnly = false,
  ids = '',
}) => {
  const {
    page: parsedPage,
    limit: parsedLimit,
    skip,
  } = parsePagination(page, limit, 48);

  const cleanSort =
    typeof sort === 'string' ? sort.toLowerCase() : 'featured';

  const sortOrder = SORT_MAP[cleanSort] || SORT_MAP.featured;

  const cacheKey = `storefront:products:${JSON.stringify({
    page: parsedPage,
    limit: parsedLimit,
    search:
      typeof search === 'string' ? search.trim().toLowerCase() : '',
    category: String(category || '').toLowerCase(),
    brand: String(brand || '').toLowerCase(),
    tier: String(tier || '').toLowerCase(),
    minPrice: minPrice ?? '',
    maxPrice: maxPrice ?? '',
    sort: cleanSort,
    featuredOnly: featuredOnly === true || featuredOnly === 'true',
    ids: Array.isArray(ids) ? ids.join(',') : String(ids || ''),
  })}`;

  return getOrSetCache(cacheKey, 30000, async () => {
    const activeCategories = await getActiveCategoryIds();

    const query = await buildStorefrontProductQuery(
      {
        search,
        category,
        brand,
        tier,
        minPrice,
        maxPrice,
        featuredOnly,
        ids,
      },
      activeCategories
    );

    const productsQuery = Product.find(query)
      .select(STOREFRONT_PRODUCT_CARD_PROJECTION)
      .populate('category', 'name slug image')
      .sort(sortOrder)
      .skip(skip)
      .limit(parsedLimit)
      .lean();

    if (cleanSort === 'name_asc' || cleanSort === 'name_desc') {
      productsQuery.collation({
        locale: 'en',
        strength: 2,
      });
    }

    const [totalProducts, products] = await Promise.all([
      Product.countDocuments(query),
      productsQuery,
    ]);

    // Attach variants
    const productsWithVariants =
      await attachVariantsToProducts(products);

    // Apply active offers
    const offersMap = await getActiveOffersMap();

    const productsWithOffers = productsWithVariants.map((p) =>
      attachBestOfferToProduct(p, offersMap)
    );

    const totalPages =
      Math.ceil(totalProducts / parsedLimit) || 1;

    return {
      products: productsWithOffers,
      pagination: {
        currentPage: parsedPage,
        totalPages,
        totalProducts,
        limit: parsedLimit,
        showingFrom: totalProducts === 0 ? 0 : skip + 1,
        showingTo: Math.min(
          skip + parsedLimit,
          totalProducts
        ),
      },
    };
  });
};

// --- Filter Metadata ---

export const getStorefrontFilterMetadata = () =>
  getOrSetCache('storefront:filters', 60000, async () => {
    const activeCategories = await getActiveCategoryIds();

    const activeIds = activeCategories.map((c) => c._id);

    const [facetResult] = await Product.aggregate([
      {
        $match: {
          isDeleted: false,
          isListed: true,
          category: { $in: activeIds },
        },
      },
      {
        $facet: {
          categoryCounts: [
            {
              $group: {
                _id: '$category',
                count: { $sum: 1 },
              },
            },
          ],

          brands: [
            {
              $match: {
                brand: { $nin: ['', null] },
              },
            },
            {
              $group: {
                _id: '$brand',
                count: { $sum: 1 },
              },
            },
            {
              $sort: {
                count: -1,
                _id: 1,
              },
            },
          ],

          priceRange: [
            {
              $group: {
                _id: null,
                minPrice: { $min: '$salePrice' },
                maxPrice: { $max: '$salePrice' },
              },
            },
          ],
        },
      },
    ]);

    const categoryCounts = facetResult?.categoryCounts || [];
    const brandAgg = facetResult?.brands || [];
    const priceAgg = facetResult?.priceRange || [];

    const catCountMap = new Map(
      categoryCounts.map((item) => [
        item._id.toString(),
        item.count,
      ])
    );

    return {
      categories: activeCategories.map((cat) => ({
        ...cat,
        productCount:
          catCountMap.get(cat._id.toString()) || 0,
      })),

      brands: brandAgg.map((b) => ({
        name: b._id,
        count: b.count,
      })),

      priceRange: {
        min: priceAgg[0]?.minPrice ?? 0,
        max: priceAgg[0]?.maxPrice ?? 1500000,
      },
    };
  });

// --- Product Details ---

export const getStorefrontProductDetails = async (
  idOrSlug,
  viewerUserId = null
) => {
  const normalizedKey = String(idOrSlug).toLowerCase().trim();

  const filter = { isDeleted: false };

  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    filter._id = idOrSlug;
  } else {
    filter.slug = normalizedKey;
  }

  const cachedResult = await getOrSetCache(
    `storefront:product:${normalizedKey}`,
    20000,
    async () => {
      const product = await Product.findOne(filter)
        .populate(
          'category',
          'name slug isListed isBlocked isDeleted'
        )
        .lean();

      if (
        !product ||
        !product.isListed ||
        !product.category ||
        product.category.isDeleted ||
        !product.category.isListed ||
        product.category.isBlocked
      ) {
        throw new ApiError(
          HTTP_STATUS.GONE,
          PRODUCT_MESSAGES.UNAVAILABLE,
          { code: 'PRODUCT_UNAVAILABLE' }
        );
      }

      const [
        relatedWithVariants,
        coupons,
        productWithVariants,
      ] = await Promise.all([
        Product.find({
          _id: { $ne: product._id },
          category: product.category._id,
          isDeleted: false,
          isListed: true,
        })
          .select(STOREFRONT_PRODUCT_CARD_PROJECTION)
          .populate('category', 'name slug')
          .sort({
            isFeatured: -1,
            createdAt: -1,
          })
          .limit(5)
          .lean()
          .then((items) => attachVariantsToProducts(items)),

        getAvailableCouponsForProduct(product),

        attachVariantsToProduct(product),
      ]);

      // Apply active offer to product details
      const offersMap = await getActiveOffersMap();

      const productWithOffers = attachBestOfferToProduct(
        productWithVariants,
        offersMap
      );

      return {
        product: productWithOffers,
        relatedProducts: relatedWithVariants,
        coupons,
      };
    }
  );

  // Review eligibility is per-viewer and intentionally outside the shared
  // cache: only buyers with a delivered order item for this product may post.
  const reviewAccess = {
    canReview: false,
    hasReviewed: false,
  };

  if (viewerUserId && cachedResult?.product) {
    reviewAccess.hasReviewed = (
      cachedResult.product.reviews || []
    ).some(
      (review) =>
        String(review.userId) === String(viewerUserId)
    );

    reviewAccess.canReview = await hasDeliveredOrderItem(
      viewerUserId,
      cachedResult.product._id
    );
  }

  return {
    ...cachedResult,
    reviewAccess,
  };
};

// --- Add Review ---

export const addStorefrontProductReview = async ({
  idOrSlug,
  user,
  rating,
  comment = '',
  files = [],
  keepImages = null,
}) => {
  const numericRating = Number(rating);

  if (
    !Number.isFinite(numericRating) ||
    numericRating < 1 ||
    numericRating > 5
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      PRODUCT_MESSAGES.RATING_RANGE
    );
  }

  const filter = { isDeleted: false };

  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    filter._id = idOrSlug;
  } else {
    filter.slug = String(idOrSlug).toLowerCase().trim();
  }

  const product = await Product.findOne(filter).populate(
    'category',
    'isListed isBlocked isDeleted'
  );

  if (
    !product ||
    !product.isListed ||
    !product.category ||
    product.category.isDeleted ||
    !product.category.isListed ||
    product.category.isBlocked
  ) {
    throw new ApiError(
      HTTP_STATUS.GONE,
      PRODUCT_MESSAGES.UNAVAILABLE,
      { code: 'PRODUCT_UNAVAILABLE' }
    );
  }

  const canReview = await hasDeliveredOrderItem(
    user._id,
    product._id
  );

  if (!canReview) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      REVIEW_MESSAGES.DELIVERED_ONLY
    );
  }

  const existingIdx = product.reviews.findIndex(
    (r) => r.userId.toString() === user._id.toString()
  );

  const totalImagesCount =
    (Array.isArray(keepImages) ? keepImages.length : 0) +
    (Array.isArray(files) ? files.length : 0);

  if (totalImagesCount > 4) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'You can upload up to 4 review images'
    );
  }

  // Upload review photos only after eligibility passes
  // (magic-byte verified inside uploadToR2).
  const uploadedImages = [];

  for (const file of files || []) {
    uploadedImages.push(
      await uploadToR2(file, 'reviews')
    );
  }

  if (existingIdx > -1) {
    const existingReview = product.reviews[existingIdx];

    existingReview.rating = numericRating;
    existingReview.comment = String(comment).trim();
    existingReview.userName = user.name;
    existingReview.isEdited = true;
    existingReview.editedAt = new Date();

    existingReview.images =
      keepImages !== null
        ? [...keepImages, ...uploadedImages]
        : uploadedImages.length > 0
          ? uploadedImages
          : existingReview.images || [];
  } else {
    product.reviews.unshift({
      userId: user._id,
      userName: user.name,
      rating: numericRating,
      comment: String(comment).trim(),
      images: uploadedImages,
    });
  }

  recalculateProductRatingStats(product);

  await product.save();

  invalidateStorefrontCatalogCache();

  return product;
};
