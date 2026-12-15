// Wishlist Controller: view and toggle user wishlist items

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { WISHLIST_MESSAGES } from '../../../constants/messages.js';
import {
  getUserWishlist,
  toggleWishlistItem,
} from '../../../services/shopping/wishlistService.js';

// --- Get Wishlist ---
export const getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getUserWishlist(req.user._id);
  res.status(HTTP_STATUS.OK).json({
    success: true,
    wishlist,
  });
});

// --- Toggle Wishlist ---
export const toggleWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const { added, wishlist } = await toggleWishlistItem({
    userId: req.user._id,
    productId,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    added,
    message: added ? WISHLIST_MESSAGES.ADDED : WISHLIST_MESSAGES.REMOVED,
    wishlist,
  });
});
