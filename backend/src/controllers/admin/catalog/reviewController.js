// Admin Review Controller: list and moderate product reviews

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { REVIEW_MESSAGES } from '../../../constants/messages.js';
import { validateObjectId } from '../../../validators/authValidator.js';
import {
  deleteAdminProductReview,
  listAdminReviews,
} from '../../../services/catalog/reviewService.js';

// --- Get Reviews ---
export const getReviews = asyncHandler(async (req, res) => {
  const result = await listAdminReviews({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    category: req.query.category,
    productId: req.query.productId,
    rating: req.query.rating,
    sort: req.query.sort,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Delete Review ---
export const deleteReview = asyncHandler(async (req, res) => {
  validateObjectId(req.params.productId, 'Product');
  validateObjectId(req.params.reviewId, 'Review');

  const result = await deleteAdminProductReview({
    productId: req.params.productId,
    reviewId: req.params.reviewId,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: REVIEW_MESSAGES.DELETED,
    ...result,
  });
});
