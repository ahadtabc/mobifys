// Storefront Product Service: browse, filter, inspect and review products

import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import Category from '../../models/Category.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { PRODUCT_MESSAGES } from '../../constants/messages.js';
import { getAvailableCouponsForProduct } from '../shopping/couponService.js';
import {
  attachVariantsToProduct,
  attachVariantsToProducts,
  findProductIdsByTier,
} from './variantService.js';
import { recalculateProductRatingStats } from './reviewService.js';

// --- Helpers ---
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const SORT_MAP = {
  featured: { isFeatured: -1, createdAt: -1 },
  latest: { createdAt: -1 },
  price_asc: { salePrice: 1, createdAt: -1 },
  price_desc: { salePrice: -1, createdAt: -1 },
  name_asc: { name: 1, createdAt: -1 },
  name_desc: { name: -1, createdAt: -1 },
};

const getActiveCategoryIds = async () => {
  const activeCategories = await Category.find({
    isDeleted: false,
    isListed: true,
    isBlocked: { $ne: true },
  })
    .select('_id name slug image description')
    .sort({ createdAt: 1 })
    .lean();

  return activeCategories;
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
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(48, Math.max(1, parseInt(limit, 10) || 9));
  const cleanSearch = typeof search === 'string' ? search.trim() : '';
  const cleanSort = typeof sort === 'string' ? sort.toLowerCase() : 'featured';
  const sortOrder = SORT_MAP[cleanSort] || SORT_MAP.featured;

  const activeCategories = await getActiveCategoryIds();

  const activeCategoryMap = new Map(
    activeCategories.map((c) => [c._id.toString(), c])
  );

  const activeSlugMap = new Map(
    activeCategories.map((c) => [c.slug.toLowerCase(), c._id])
  );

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
    const tokens = String(category)
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const matchedIds = tokens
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

    if (matchedIds.length > 0) {
      query.category = { $in: matchedIds };
    } else {
      query.category = { $in: [] };
    }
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

  const parsedMin =
    minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;

  const parsedMax =
    maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;

  if (
    (parsedMin !== null && Number.isFinite(parsedMin)) ||
    (parsedMax !== null && Number.isFinite(parsedMax))
  ) {
    query.salePrice = {};

    if (
      parsedMin !== null &&
      Number.isFinite(parsedMin) &&
      parsedMin >= 0
    ) {
      query.salePrice.$gte = parsedMin;
    }

    if (
      parsedMax !== null &&
      Number.isFinite(parsedMax) &&
      parsedMax >= 0
    ) {
      query.salePrice.$lte = parsedMax;
    }
  }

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

  const skip = (parsedPage - 1) * parsedLimit;

  const productsQuery = Product.find(query)
    .populate('category', 'name slug image')
    .sort(sortOrder)
    .skip(skip)
    .limit(parsedLimit)
    .lean();

  if (cleanSort === 'name_asc' || cleanSort === 'name_desc') {
    productsQuery.collation({ locale: 'en', strength: 2 });
  }

  const [totalProducts, products] = await Promise.all([
    Product.countDocuments(query),
    productsQuery,
  ]);

  const productsWithVariants = await attachVariantsToProducts(products);
  const totalPages = Math.ceil(totalProducts / parsedLimit) || 1;

  return {
    products: productsWithVariants,
    pagination: {
      currentPage: parsedPage,
      totalPages,
      totalProducts,
      limit: parsedLimit,
      showingFrom: totalProducts === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalProducts),
    },
  };
};

// --- Filter Metadata ---
export const getStorefrontFilterMetadata = async () => {
  const activeCategories = await getActiveCategoryIds();
  const activeIds = activeCategories.map((c) => c._id);

  const baseMatch = {
    isDeleted: false,
    isListed: true,
    category: { $in: activeIds },
  };

  const [categoryCounts, brandAgg, priceAgg] = await Promise.all([
    Product.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),

    Product.aggregate([
      { $match: { ...baseMatch, brand: { $nin: ['', null] } } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),

    Product.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: null,
          minPrice: { $min: '$salePrice' },
          maxPrice: { $max: '$salePrice' },
        },
      },
    ]),
  ]);

  const catCountMap = new Map(
    categoryCounts.map((item) => [
      item._id.toString(),
      item.count,
    ])
  );

  return {
    categories: activeCategories.map((cat) => ({
      ...cat,
      productCount: catCountMap.get(cat._id.toString()) || 0,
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
};

// --- Product Details ---
export const getStorefrontProductDetails = async (idOrSlug) => {
  const filter = { isDeleted: false };

  if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
    filter._id = idOrSlug;
  } else {
    filter.slug = String(idOrSlug).toLowerCase().trim();
  }

  const product = await Product.findOne(filter)
    .populate('category', 'name slug isListed isBlocked isDeleted')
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

  const [relatedProducts, coupons, productWithVariants] = await Promise.all([
    Product.find({
      _id: { $ne: product._id },
      category: product.category._id,
      isDeleted: false,
      isListed: true,
    })
      .populate('category', 'name slug')
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(5)
      .lean(),
    getAvailableCouponsForProduct(product),
    attachVariantsToProduct(product),
  ]);

  const relatedWithVariants = await attachVariantsToProducts(relatedProducts);

  return {
    product: productWithVariants,
    relatedProducts: relatedWithVariants,
    coupons,
  };
};

// --- Add Review ---
export const addStorefrontProductReview = async ({
  idOrSlug,
  user,
  rating,
  comment = '',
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

  const existingIdx = product.reviews.findIndex(
    (r) => r.userId.toString() === user._id.toString()
  );

  if (existingIdx > -1) {
    product.reviews[existingIdx].rating = numericRating;
    product.reviews[existingIdx].comment = String(comment).trim();
    product.reviews[existingIdx].userName = user.name;
  } else {
    product.reviews.unshift({
      userId: user._id,
      userName: user.name,
      rating: numericRating,
      comment: String(comment).trim(),
    });
  }

  recalculateProductRatingStats(product);

  await product.save();

  return product;
};
