// User Cart Controller: manage customer shopping cart items

import asyncHandler from '../../utils/asyncHandler.js';
import {
  addItemToCart,
  getUserCart,
  removeCartItem,
  updateCartItemQuantity,
} from '../../services/cartService.js';

// --- Get Cart ---
export const getCart = asyncHandler(async (req, res) => {
  const cart = await getUserCart(req.user._id);
  res.status(200).json({
    success: true,
    cart,
  });
});

// --- Add to Cart ---
export const addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity, selectedColor, selectedTier } = req.body;
  const { cart, wishlist } = await addItemToCart({
    userId: req.user._id,
    productId,
    quantity,
    selectedColor,
    selectedTier,
  });

  res.status(200).json({
    success: true,
    message: 'Added to cart',
    cart,
    wishlist,
  });
});

// --- Update Cart ---
export const updateCartQuantity = asyncHandler(async (req, res) => {
  const { productId, action, quantity } = req.body;
  const cart = await updateCartItemQuantity({
    userId: req.user._id,
    productId,
    action,
    quantity,
  });

  res.status(200).json({
    success: true,
    cart,
  });
});

// --- Delete Cart Item ---
export const deleteCartItem = asyncHandler(async (req, res) => {
  const cart = await removeCartItem({
    userId: req.user._id,
    productId: req.params.productId,
  });

  res.status(200).json({
    success: true,
    message: 'Removed from cart',
    cart,
  });
});