// Review Service: recalculate ratings, list and delete admin reviews

import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import Order from '../../models/Order.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { PRODUCT_MESSAGES, REVIEW_MESSAGES } from '../../constants/messages.js';
import { escapeRegex, parsePagination } from '../../utils/queryHelpers.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

// --- Helpers ---
const SORT_STAGE_MAP = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  highest: { rating: -1, createdAt: -1 },
  lowest: { rating: 1, createdAt: -1 },
};

// Only buyers who actually received the product (delivered order item that
// has not been cancelled/returned) may review it.
export const hasDeliveredOrderItem = async (userId, productId) => {
  if (!userId || !productId) return false;
  const orders = await Order.find({
    user: userId,
    'items.product': productId,
    $or: [{ status: 'Delivered' }, { 'items.fulfillmentStatus': 'Delivered' }],
  })
    .select('status items.product items.status items.fulfillmentStatus')
    .lean();

  return orders.some((order) =>
    order?.items?.some(
      (item) =>
        String(item.product) === String(productId) &&
        item.status === 'Active' &&
        (item.fulfillmentStatus === 'Delivered' || order.status === 'Delivered')
    )
  );
};

// Remove a user's review for a product (used when their return completes).
// Returns a snapshot of the removed review, or null when there was none.
export const removeUserReviewForProduct = async ({ userId, productId }) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) return null;

  const targetIndex = product.reviews.findIndex(
    (review) => String(review.userId) === String(userId)
  );
  if (targetIndex === -1) return null;

  const [removed] = product.reviews.splice(targetIndex, 1);
  recalculateProductRatingStats(product);
  await product.save();
  invalidateStorefrontCatalogCache();

  return {
    rating: removed.rating,
    comment: removed.comment || '',
    userName: removed.userName || '',
    createdAt: removed.createdAt || null,
  };
};

export const recalculateProductRatingStats = (product) => {
  const reviews = Array.isArray(product?.reviews) ? product.reviews : [];
  product.ratingsCount = reviews.length;
  const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  product.ratingsAverage =
    product.ratingsCount > 0
      ? Number((sum / product.ratingsCount).toFixed(1))
      : 0;
};

// --- List Reviews ---
export const listAdminReviews = async ({
  page = 1,
  limit = 10,
  search = '',
  category = 'all',
  productId = 'all',
  rating = 'all',
  sort = 'newest',
}) => {
  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 100);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';
  const cleanSort = typeof sort === 'string' ? sort.toLowerCase() : 'newest';
  const sortStage = SORT_STAGE_MAP[cleanSort] || SORT_STAGE_MAP.newest;

  const productMatch = {
    isDeleted: false,
    'reviews.0': { $exists: true },
  };

  if (category && category !== 'all') {
    if (!mongoose.Types.ObjectId.isValid(category)) {
      return {
        reviews: [],
        stats: { totalReviews: 0, averageRating: 0, fiveStarCount: 0, lowRatingCount: 0 },
        pagination: {
          currentPage: parsedPage,
          totalPages: 1,
          totalReviews: 0,
          limit: parsedLimit,
          showingFrom: 0,
          showingTo: 0,
        },
      };
    }
    productMatch.category = new mongoose.Types.ObjectId(category);
  }

  if (productId && productId !== 'all') {
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return {
        reviews: [],
        stats: { totalReviews: 0, averageRating: 0, fiveStarCount: 0, lowRatingCount: 0 },
        pagination: {
          currentPage: parsedPage,
          totalPages: 1,
          totalReviews: 0,
          limit: parsedLimit,
          showingFrom: 0,
          showingTo: 0,
        },
      };
    }
    productMatch._id = new mongoose.Types.ObjectId(productId);
  }

  const reviewMatch = {};
  const parsedRating = Number(rating);
  if (rating && rating !== 'all' && Number.isInteger(parsedRating) && parsedRating >= 1 && parsedRating <= 5) {
    reviewMatch.rating = parsedRating;
  }

  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    reviewMatch.$or = [
      { userName: regex },
      { comment: regex },
      { 'product.name': regex },
      { 'product.sku': regex },
      { 'category.name': regex },
    ];
  }

  const pipeline = [
    { $match: productMatch },
    {
      $lookup: {
        from: 'categories',
        localField: 'category',
        foreignField: '_id',
        as: 'categoryDoc',
      },
    },
    {
      $unwind: {
        path: '$categoryDoc',
        preserveNullAndEmptyArrays: true,
      },
    },
    { $unwind: '$reviews' },
    {
      $project: {
        _id: '$reviews._id',
        rating: '$reviews.rating',
        comment: '$reviews.comment',
        images: { $ifNull: ['$reviews.images', []] },
        userId: '$reviews.userId',
        userName: '$reviews.userName',
        createdAt: '$reviews.createdAt',
        updatedAt: '$reviews.updatedAt',
        product: {
          _id: '$_id',
          name: '$name',
          slug: '$slug',
          sku: '$sku',
          image: { $arrayElemAt: ['$images', 0] },
          ratingsAverage: '$ratingsAverage',
          ratingsCount: '$ratingsCount',
        },
        category: {
          _id: '$categoryDoc._id',
          name: '$categoryDoc.name',
          slug: '$categoryDoc.slug',
        },
      },
    },
  ];

  if (Object.keys(reviewMatch).length > 0) {
    pipeline.push({ $match: reviewMatch });
  }

  pipeline.push(
    { $sort: sortStage },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: parsedLimit }],
        summary: [
          {
            $group: {
              _id: null,
              totalReviews: { $sum: 1 },
              averageRating: { $avg: '$rating' },
              fiveStarCount: {
                $sum: { $cond: [{ $eq: ['$rating', 5] }, 1, 0] },
              },
              lowRatingCount: {
                $sum: { $cond: [{ $lte: ['$rating', 2] }, 1, 0] },
              },
            },
          },
        ],
      },
    }
  );

  const [aggregated] = await Product.aggregate(pipeline);
  const items = aggregated?.items || [];
  const rawSummary = aggregated?.summary?.[0];
  const totalReviews = rawSummary?.totalReviews || 0;
  const totalPages = Math.ceil(totalReviews / parsedLimit) || 1;

  return {
    reviews: items,
    stats: {
      totalReviews,
      averageRating: rawSummary?.averageRating
        ? Number(rawSummary.averageRating.toFixed(1))
        : 0,
      fiveStarCount: rawSummary?.fiveStarCount || 0,
      lowRatingCount: rawSummary?.lowRatingCount || 0,
    },
    pagination: {
      currentPage: parsedPage,
      totalPages,
      totalReviews,
      limit: parsedLimit,
      showingFrom: totalReviews === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalReviews),
    },
  };
};

// --- Delete Review ---
export const deleteAdminProductReview = async ({ productId, reviewId }) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, PRODUCT_MESSAGES.NOT_FOUND);
  }

  const targetIndex = product.reviews.findIndex(
    (review) => String(review._id) === String(reviewId)
  );

  if (targetIndex === -1) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, REVIEW_MESSAGES.NOT_FOUND);
  }

  product.reviews.splice(targetIndex, 1);
  recalculateProductRatingStats(product);
  await product.save();
  invalidateStorefrontCatalogCache();

  return {
    productId: product._id,
    ratingsAverage: product.ratingsAverage,
    ratingsCount: product.ratingsCount,
  };
};
