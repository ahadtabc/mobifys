// Cart Service: manage user cart items and checkout validation

import Cart from '../../models/Cart.js';
import Product from '../../models/Product.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { CART_MESSAGES, PRODUCT_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { validateCouponForCartItems } from '../shopping/couponService.js';
import {
  attachVariantsToProduct,
  attachVariantsToProducts,
} from '../catalog/variantService.js';

// --- Helpers ---
const findMatchingVariant = (product, selectedColor = '', selectedTier = '') => {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  if (variants.length === 0) return null;

  const cleanColor = String(selectedColor || '').trim();
  const cleanTier = String(selectedTier || '').trim();

  if (cleanColor && cleanTier) {
    const exact = variants.find(
      (v) => v.color === cleanColor && v.tier === cleanTier
    );
    if (exact) return exact;
  }

  if (cleanTier) {
    const byTier = variants.find((v) => v.tier === cleanTier);
    if (byTier) return byTier;
  }

  if (cleanColor) {
    const byColor = variants.find((v) => v.color === cleanColor);
    if (byColor) return byColor;
  }

  return null;
};

const resolveItemMetrics = (product, selectedColor = '', selectedTier = '') => {
  const variant = findMatchingVariant(product, selectedColor, selectedTier);
  const stock =
    variant && variant.stock !== undefined && variant.stock !== null
      ? variant.isActive === false
        ? 0
        : Number(variant.stock)
      : Number(product.stock ?? 0);
  const regularPrice =
    variant && Number(variant.regularPrice) > 0
      ? Number(variant.regularPrice)
      : Number(product.regularPrice || 0);
  const salePrice =
    variant && Number(variant.salePrice) > 0
      ? Number(variant.salePrice)
      : Number(product.salePrice || 0);
  const maxOrderQuantity =
    variant && variant.maxOrderQuantity !== undefined && variant.maxOrderQuantity !== null
      ? Number(variant.maxOrderQuantity)
      : Number(product.maxOrderQuantity || 5);

  return {
    variantId: variant?._id || null,
    stock,
    regularPrice,
    salePrice,
    maxOrderQuantity,
    sku: variant?.sku || product.sku || '',
  };
};

const isProductSellable = (product) =>
  Boolean(
    product &&
      !product.isDeleted &&
      product.isListed &&
      product.category &&
      !product.category.isDeleted &&
      product.category.isListed &&
      !product.category.isBlocked
  );

const assertProductAvailable = (product, message) => {
  if (!isProductSellable(product)) {
    throw new ApiError(HTTP_STATUS.GONE, message, {
      code: 'PRODUCT_UNAVAILABLE',
    });
  }
};

const formatCartLineItem = (item, productMap) => {
  const p = productMap.get(String(item.product._id)) || item.product;
  const metrics = resolveItemMetrics(p, item.selectedColor, item.selectedTier);
  const isCategoryActive = Boolean(
    p.category && !p.category.isDeleted && p.category.isListed && !p.category.isBlocked
  );
  const isAvailable = Boolean(!p.isDeleted && p.isListed && isCategoryActive);
  const isOutOfStock = !isAvailable || metrics.stock <= 0;
  const exceedsStock = isAvailable && item.quantity > metrics.stock;
  const maxOrderQty = metrics.maxOrderQuantity || 5;
  const maxAllowed = Math.max(1, Math.min(metrics.stock || 1, maxOrderQty));
  const exceedsMaxLimit = isAvailable && item.quantity > maxOrderQty;
  const lineMrp = metrics.regularPrice * item.quantity;
  const lineSale = metrics.salePrice * item.quantity;

  return {
    _id: item._id,
    variantId: metrics.variantId,
    product: {
      ...p,
      stock: metrics.stock,
      regularPrice: metrics.regularPrice,
      salePrice: metrics.salePrice,
      sku: metrics.sku,
    },
    quantity: item.quantity,
    selectedColor: item.selectedColor || '',
    selectedTier: item.selectedTier || '',
    isAvailable,
    isOutOfStock,
    exceedsStock,
    exceedsMaxLimit,
    maxAllowed,
    lineMrp,
    lineSale,
    lineSavings: Math.max(0, lineMrp - lineSale),
  };
};

const buildCartPayload = async (userId) => {
  const cart = await Cart.findOne({ userId })
    .populate({
      path: 'items.product',
      select:
        'name slug sku brand category regularPrice salePrice discountPercentage stock maxOrderQuantity images variants isListed isDeleted',
      populate: {
        path: 'category',
        select: 'name slug isListed isBlocked isDeleted',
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

  const activeCartItems = cart.items.filter((item) => item.product);
  const productsWithVariants = await attachVariantsToProducts(
    activeCartItems.map((item) => item.product)
  );
  const productMap = new Map(
    productsWithVariants.map((prod) => [String(prod._id), prod])
  );

  const formattedItems = activeCartItems.map((item) => {
    const formatted = formatCartLineItem(item, productMap);
    if (formatted.isOutOfStock || formatted.exceedsStock || formatted.exceedsMaxLimit) {
      hasUnavailableItems = true;
    }
    totalItems += formatted.quantity;
    if (!formatted.isOutOfStock) {
      subtotalMrp += formatted.lineMrp;
      subtotalSale += formatted.lineSale;
    }
    return formatted;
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

  const rawProduct = await Product.findById(productId)
    .populate('category', 'isListed isBlocked isDeleted')
    .lean();
  const product = await attachVariantsToProduct(rawProduct);
  assertProductAvailable(product, PRODUCT_MESSAGES.UNAVAILABLE);

  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = new Cart({ userId, items: [] });
  }

  const existingIndex = cart.items.findIndex(
    (item) => item.product.toString() === product._id.toString()
  );

  const existingItem = existingIndex > -1 ? cart.items[existingIndex] : null;
  const fallbackVariant =
    Array.isArray(product.variants) && product.variants.length > 0
      ? product.variants.find((v) => v.isActive !== false && (v.stock ?? product.stock ?? 0) > 0) ||
        product.variants.find((v) => v.isActive !== false) ||
        product.variants[0]
      : null;

  const nextColor =
    selectedColor || existingItem?.selectedColor || fallbackVariant?.color || '';
  const nextTier =
    selectedTier || existingItem?.selectedTier || fallbackVariant?.tier || '';
  const metrics = resolveItemMetrics(product, nextColor, nextTier);

  if (metrics.stock <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CART_MESSAGES.OUT_OF_STOCK);
  }

  const maxOrderQty = metrics.maxOrderQuantity || 5;
  const maxLimit = Math.min(metrics.stock, maxOrderQty);

  if (existingIndex > -1) {
    const currentQty = cart.items[existingIndex].quantity;
    if (currentQty >= maxLimit) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        metrics.stock < maxOrderQty
          ? CART_MESSAGES.onlyInStock(metrics.stock)
          : CART_MESSAGES.maxPerOrder(maxLimit)
      );
    }
    cart.items[existingIndex].quantity = Math.min(maxLimit, currentQty + addQty);
    cart.items[existingIndex].variant = metrics.variantId;
    if (selectedColor) cart.items[existingIndex].selectedColor = selectedColor;
    if (selectedTier) cart.items[existingIndex].selectedTier = selectedTier;
  } else {
    if (addQty > maxLimit) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, CART_MESSAGES.maxAddLimit(maxLimit));
    }
    cart.items.push({
      product: product._id,
      variant: metrics.variantId,
      quantity: addQty,
      selectedColor: nextColor,
      selectedTier: nextTier || 'Standard',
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

// --- Update Item ---
export const updateCartItemQuantity = async ({ userId, productId, action, quantity }) => {
  validateObjectId(productId, 'Product');

  const cart = await Cart.findOne({ userId });
  if (!cart) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, CART_MESSAGES.NOT_FOUND);
  }

  const itemIndex = cart.items.findIndex(
    (item) => item.product.toString() === productId.toString()
  );
  if (itemIndex === -1) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, CART_MESSAGES.ITEM_NOT_FOUND);
  }

  const rawProduct = await Product.findById(productId)
    .populate('category', 'isListed isBlocked isDeleted')
    .lean();
  const product = await attachVariantsToProduct(rawProduct);
  assertProductAvailable(product, CART_MESSAGES.UNAVAILABLE_REMOVE);

  const cartItem = cart.items[itemIndex];
  const metrics = resolveItemMetrics(
    product,
    cartItem.selectedColor,
    cartItem.selectedTier
  );

  if (metrics.stock <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CART_MESSAGES.OUT_OF_STOCK_REMOVE);
  }

  const currentQty = cartItem.quantity;
  let nextQty = currentQty;

  if (action === 'increment') {
    nextQty = currentQty + 1;
  } else if (action === 'decrement') {
    nextQty = currentQty - 1;
  } else if (quantity !== undefined) {
    nextQty = parseInt(quantity, 10);
  }

  if (!Number.isInteger(nextQty) || nextQty < 1) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CART_MESSAGES.MIN_QUANTITY);
  }

  const maxOrderLimit = metrics.maxOrderQuantity || 5;
  if (nextQty > metrics.stock) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CART_MESSAGES.onlyInStock(metrics.stock));
  }
  if (nextQty > maxOrderLimit) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CART_MESSAGES.maxPerOrder(maxOrderLimit));
  }

  cart.items[itemIndex].quantity = nextQty;
  await cart.save();

  return buildCartPayload(userId);
};

// --- Delete Item ---
export const removeCartItem = async ({ userId, productId }) => {
  validateObjectId(productId, 'Product');

  await Cart.updateOne(
    { userId },
    { $pull: { items: { product: productId } } }
  );

  return buildCartPayload(userId);
};

// --- Checkout Validation ---
export const validateCartForCheckout = async ({ userId, couponCode = '' }) => {
  const cart = await buildCartPayload(userId);

  if (!cart.items.length) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CART_MESSAGES.EMPTY);
  }

  if (cart.hasUnavailableItems || !cart.canCheckout) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.UNAVAILABLE_CHECKOUT
    );
  }

  let appliedCoupon = null;
  let couponDiscount = 0;
  let discountedSubtotal = cart.subtotalSale;

  if (couponCode && String(couponCode).trim()) {
    const couponResult = await validateCouponForCartItems({
      code: couponCode,
      items: cart.items,
      subtotalSale: cart.subtotalSale,
    });
    appliedCoupon = couponResult.coupon;
    couponDiscount = couponResult.discountAmount;
    discountedSubtotal = couponResult.finalTotal;
  }

  const taxAmount = 0;
  const shippingFee = discountedSubtotal >= 1000 ? 0 : 99;
  const finalTotal = Math.max(0, discountedSubtotal + taxAmount + shippingFee);

  return {
    cart,
    coupon: appliedCoupon,
    couponDiscount,
    taxAmount,
    shippingFee,
    finalTotal,
  };
};
