// Cart Controller: manage user shopping cart endpoints

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { CART_MESSAGES } from '../../../constants/messages.js';
import {
  addItemToCart,
  getUserCart,
  removeCartItem,
  removeSelectedCartItems,
  updateCartItemQuantity,
  updateCartSelection,
  validateCartForCheckout,
} from '../../../services/shopping/cartService.js';

// --- Get Cart ---
export const getCart = asyncHandler(async (req, res) => {
  const cart = await getUserCart(req.user._id);
  res.status(HTTP_STATUS.OK).json({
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

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CART_MESSAGES.ADDED,
    cart,
    wishlist,
  });
});

// --- Update Quantity ---
export const updateCartQuantity = asyncHandler(async (req, res) => {
  const { itemId, productId, action, quantity } = req.body;
  const cart = await updateCartItemQuantity({
    userId: req.user._id,
    itemId,
    productId,
    action,
    quantity,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    cart,
  });
});

// --- Remove Item ---
export const deleteCartItem = asyncHandler(async (req, res) => {
  const cart = await removeCartItem({
    userId: req.user._id,
    itemId: req.params.itemId || req.query.itemId || req.body?.itemId,
    productId: req.params.productId,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CART_MESSAGES.REMOVED,
    cart,
  });
});

// --- Update Selection ---
export const updateSelection = asyncHandler(async (req, res) => {
  const { itemId, itemIds, selected, selectAll } = req.body || {};
  const cart = await updateCartSelection({
    userId: req.user._id,
    itemId,
    itemIds,
    selected,
    selectAll,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    cart,
  });
});

// --- Remove Selected Items ---
export const deleteSelectedItems = asyncHandler(async (req, res) => {
  const cart = await removeSelectedCartItems({
    userId: req.user._id,
    itemIds: req.body?.itemIds,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CART_MESSAGES.REMOVED,
    cart,
  });
});

// --- Validate Checkout ---
export const validateCheckout = asyncHandler(async (req, res) => {
  const result = await validateCartForCheckout({
    userId: req.user._id,
    couponCode: req.body?.couponCode || '',
    selectedItemIds: req.body?.selectedItemIds,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: CART_MESSAGES.VERIFIED,
    ...result,
  });
});