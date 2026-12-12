// Wishlist Service: fetch and toggle user wishlist items

import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import { attachVariantsToProducts } from '../catalog/variantService.js';

// --- Get Wishlist ---

export const getUserWishlist = async (userId) => {
  const user = await User.findById(userId)
  .populate({
    path: 'wishlist',
    match: { isDeleted: false, isListed: true },
    populate: { path: 'category', select: 'name slug isListed isBlocked isDeleted' },
  })
  .select('wishlist')
  .lean();
  
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  
  const activeWishlist = (user.wishlist || []).filter(
    (item) =>
      item &&
      item.category &&
      !item.category.isDeleted &&
      item.category.isListed &&
      !item.category.isBlocked
  );
  return attachVariantsToProducts(activeWishlist);
};

// --- Toggle Wishlist ---

export const toggleWishlistItem = async ({ userId, productId }) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ApiError(400, 'Invalid product id');
  }

  const product = await Product.findOne({
    _id: productId,
    isDeleted: false,
    isListed: true,
  })
    .populate('category', 'isListed isBlocked isDeleted')
    .select('_id category')
    .lean();

  if (
    !product ||
    !product.category ||
    product.category.isDeleted ||
    !product.category.isListed ||
    product.category.isBlocked
  ) {
    throw new ApiError(404, 'Product not found');
  }

  const existingUser = await User.findById(userId).select('wishlist').lean();
  if (!existingUser) {
    throw new ApiError(404, 'User not found');
  }

  const alreadySaved = (existingUser.wishlist || []).some(
    (id) => String(id) === String(product._id)
  );

  const updateOp = alreadySaved
    ? { $pull: { wishlist: product._id } }
    : { $addToSet: { wishlist: product._id } };

  const updatedUser = await User.findByIdAndUpdate(userId, updateOp, {
    returnDocument: 'after',
  })
    .select('wishlist')
    .lean();

  return {
    added: !alreadySaved,
    wishlist: updatedUser?.wishlist || [],
  };
};
