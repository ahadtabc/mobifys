// Cart Service: cart summary, item management, and stock validation

import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { validateObjectId } from '../validators/authValidator.js';

// --- Build Cart Payload ---
const buildCartPayload = async (userId) => {
  const cart = await Cart.findOne({ userId })
    .populate({
      path: 'items.product',
      select:
        'name slug sku brand category regularPrice salePrice discountPercentage stock maxOrderQuantity images variants isListed isDeleted',
      populate: {
        path: 'category',
        select: 'name slug isListed isDeleted',
      },
    })
    .lean();

  if (!cart || !Array.isArray(cart.items)) {
    return {
      items: [],
      totalItems: 0,
      subtotalMrp: 0,
      subtotalSale: 0,
      totalDiscount: 0,
      hasUnavailableItems: false,
      canCheckout: false,
    };
  }

  let totalItems = 0;
  let subtotalMrp = 0;
  let subtotalSale = 0;
  let hasUnavailableItems = false;

  const formattedItems = cart.items
    .filter((item) => item.product)
    .map((item) => {
      const p = item.product;
      const isCategoryActive = Boolean(
        p.category && !p.category.isDeleted && p.category.isListed
      );
      const isAvailable = Boolean(!p.isDeleted && p.isListed && isCategoryActive);
      const isOutOfStock = !isAvailable || (p.stock ?? 0) <= 0;
      const exceedsStock = isAvailable && item.quantity > p.stock;
      const maxAllowed = Math.max(
        1,
        Math.min(p.stock || 1, p.maxOrderQuantity || 5)
      );

      if (isOutOfStock || exceedsStock) {
        hasUnavailableItems = true;
      }

      const unitMrp = Number(p.regularPrice) || 0;
      const unitSale = Number(p.salePrice) || 0;
      const lineMrp = unitMrp * item.quantity;
      const lineSale = unitSale * item.quantity;

      totalItems += item.quantity;
      if (!isOutOfStock) {
        subtotalMrp += lineMrp;
        subtotalSale += lineSale;
      }

      return {
        _id: item._id,
        product: p,
        quantity: item.quantity,
        selectedColor: item.selectedColor || '',
        selectedTier: item.selectedTier || '',
        isAvailable,
        isOutOfStock,
        exceedsStock,
        maxAllowed,
        lineMrp,
        lineSale,
        lineSavings: Math.max(0, lineMrp - lineSale),
      };
    });

  const totalDiscount = Math.max(0, subtotalMrp - subtotalSale);
  const canCheckout = formattedItems.length > 0 && !hasUnavailableItems;

  return {
    items: formattedItems,
    totalItems,
    subtotalMrp,
    subtotalSale,
    totalDiscount,
    hasUnavailableItems,
    canCheckout,
  };
};

// --- Get Cart ---
export const getUserCart = async (userId) => buildCartPayload(userId);

// --- Add Item ---
export const addItemToCart = async ({
  userId,
  productId,
  quantity = 1,
  selectedColor = '',
  selectedTier = '',
}) => {
  validateObjectId(productId, 'Product');
  const addQty = Math.max(1, parseInt(quantity, 10) || 1);

  const product = await Product.findById(productId)
    .populate('category', 'isListed isDeleted')
    .lean();

  if (
    !product ||
    product.isDeleted ||
    !product.isListed ||
    !product.category ||
    product.category.isDeleted ||
    !product.category.isListed
  ) {
    throw new ApiError(410, 'This product is currently unavailable or unlisted', {
      code: 'PRODUCT_UNAVAILABLE',
    });
  }

  if ((product.stock ?? 0) <= 0) {
    throw new ApiError(400, 'This product is currently out of stock');
  }

  const maxLimit = Math.min(product.stock, product.maxOrderQuantity || 5);
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = new Cart({ userId, items: [] });
  }

  const existingIndex = cart.items.findIndex(
    (item) => item.product.toString() === product._id.toString()
  );

  if (existingIndex > -1) {
    const currentQty = cart.items[existingIndex].quantity;
    if (currentQty >= maxLimit) {
      throw new ApiError(
        400,
        product.stock < (product.maxOrderQuantity || 5)
          ? `Only ${product.stock} unit(s) available in stock`
          : `Maximum ${maxLimit} units allowed per order`
      );
    }
    cart.items[existingIndex].quantity = Math.min(maxLimit, currentQty + addQty);
    if (selectedColor) cart.items[existingIndex].selectedColor = selectedColor;
    if (selectedTier) cart.items[existingIndex].selectedTier = selectedTier;
  } else {
    if (addQty > maxLimit) {
      throw new ApiError(400, `You can add up to ${maxLimit} unit(s) of this product`);
    }
    cart.items.push({
      product: product._id,
      quantity: addQty,
      selectedColor: selectedColor || product.variants?.[0]?.color || '',
      selectedTier: selectedTier || product.variants?.[0]?.tier || 'Standard',
    });
  }

  await cart.save();

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $pull: { wishlist: product._id } },
    { new: true }
  )
    .select('wishlist')
    .lean();

  const cartData = await buildCartPayload(userId);
  return {
    cart: cartData,
    wishlist: updatedUser?.wishlist || [],
  };
};

// --- Update Quantity ---
export const updateCartItemQuantity = async ({ userId, productId, action, quantity }) => {
  validateObjectId(productId, 'Product');

  const cart = await Cart.findOne({ userId });
  if (!cart) {
    throw new ApiError(404, 'Cart not found');
  }

  const itemIndex = cart.items.findIndex(
    (item) => item.product.toString() === productId.toString()
  );
  if (itemIndex === -1) {
    throw new ApiError(404, 'Item not found in cart');
  }

  const product = await Product.findById(productId)
    .populate('category', 'isListed isDeleted')
    .lean();

  if (
    !product ||
    product.isDeleted ||
    !product.isListed ||
    !product.category ||
    product.category.isDeleted ||
    !product.category.isListed
  ) {
    throw new ApiError(410, 'This product is no longer available. Please remove it from your cart.', {
      code: 'PRODUCT_UNAVAILABLE',
    });
  }

  if ((product.stock ?? 0) <= 0) {
    throw new ApiError(400, 'This product is out of stock. Please remove it to proceed.');
  }

  const currentQty = cart.items[itemIndex].quantity;
  let nextQty = currentQty;

  if (action === 'increment') {
    nextQty = currentQty + 1;
  } else if (action === 'decrement') {
    nextQty = currentQty - 1;
  } else if (quantity !== undefined) {
    nextQty = parseInt(quantity, 10);
  }

  if (!Number.isInteger(nextQty) || nextQty < 1) {
    throw new ApiError(400, 'Quantity cannot be less than 1');
  }

  const maxOrderLimit = product.maxOrderQuantity || 5;
  if (nextQty > product.stock) {
    throw new ApiError(400, `Only ${product.stock} unit(s) available in stock`);
  }
  if (nextQty > maxOrderLimit) {
    throw new ApiError(400, `Maximum ${maxOrderLimit} units allowed per order`);
  }

  cart.items[itemIndex].quantity = nextQty;
  await cart.save();

  return buildCartPayload(userId);
};

// --- Remove Item ---
export const removeCartItem = async ({ userId, productId }) => {
  validateObjectId(productId, 'Product');

  await Cart.updateOne(
    { userId },
    { $pull: { items: { product: productId } } }
  );

  return buildCartPayload(userId);
};