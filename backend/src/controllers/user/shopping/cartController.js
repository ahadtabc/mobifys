// Cart Controller: manage user shopping cart endpoints

import asyncHandler from '../../../utils/asyncHandler.js';
import {
  addItemToCart,
  getUserCart,
  removeCartItem,
  updateCartItemQuantity,
  validateCartForCheckout,
} from '../../../services/shopping/cartService.js';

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

// --- Update Quantity ---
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

// --- Remove Item ---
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

// --- Validate Checkout ---
export const validateCheckout = asyncHandler(async (req, res) => {
  const result = await validateCartForCheckout({
    userId: req.user._id,
    couponCode: req.body?.couponCode || '',
  });

  res.status(200).json({
    success: true,
    message: 'Cart verified for checkout',
    ...result,
  });
});