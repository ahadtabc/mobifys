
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
import { getActiveOffersMap } from '../marketing/offerService.js';
import {
  assertProductAvailable,
  findMatchingVariant,
  formatCartLineItem,
  isSameCartVariant,
  resolveItemMetrics,
} from './cartItemHelpers.js';

// --- Build Cart Payload ---

const buildCartPayload = async (userId, offersMap = null) => {
  // Fetch active offers if not already provided
  const activeOffersMap =
    offersMap || (await getActiveOffersMap());

  const cart = await Cart.findOne({ userId })
    .populate({
      path: 'items.product',
      select:
        'name slug sku brand category regularPrice salePrice discountPercentage stock maxOrderQuantity images colorImages variants isListed isDeleted',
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

  const activeCartItems = cart.items.filter(
    (item) => item.product
  );

  const productsWithVariants = await attachVariantsToProducts(
    activeCartItems.map((item) => item.product)
  );

  const productMap = new Map(
    productsWithVariants.map((prod) => [
      String(prod._id),
      prod,
    ])
  );

  // Pass offersMap to formatCartLineItem
  const formattedItems = activeCartItems.map((item) => {
    const formatted = formatCartLineItem(
      item,
      productMap,
      activeOffersMap
    );

    if (
      formatted.isOutOfStock ||
      formatted.exceedsStock ||
      formatted.exceedsMaxLimit
    ) {
      hasUnavailableItems = true;
    }

    totalItems += formatted.quantity;

    if (!formatted.isOutOfStock) {
      subtotalMrp += formatted.lineMrp;
      subtotalSale += formatted.lineSale;
    }

    return formatted;
  });

  const totalDiscount = Math.max(
    0,
    subtotalMrp - subtotalSale
  );

  const canCheckout =
    formattedItems.length > 0 && !hasUnavailableItems;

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

export const getUserCart = async (userId) => {
  const offersMap = await getActiveOffersMap();

  return buildCartPayload(userId, offersMap);
};

// --- Add Item ---

export const addItemToCart = async ({
  userId,
  productId,
  quantity = 1,
  selectedColor = '',
  selectedTier = '',
}) => {
  validateObjectId(productId, 'Product');

  const addQty = Math.max(
    1,
    parseInt(quantity, 10) || 1
  );

  const rawProduct = await Product.findById(productId)
    .populate('category', 'isListed isBlocked isDeleted')
    .lean();

  const product = await attachVariantsToProduct(rawProduct);

  assertProductAvailable(
    product,
    PRODUCT_MESSAGES.UNAVAILABLE
  );

  let cart = await Cart.findOne({ userId });

  if (!cart) {
    cart = new Cart({ userId, items: [] });
  }

  const hasVariants =
    Array.isArray(product.variants) &&
    product.variants.length > 0;

  const fallbackVariant = hasVariants
    ? product.variants.find(
        (v) =>
          v.isActive !== false &&
          (v.stock ?? product.stock ?? 0) > 0
      ) ||
      product.variants.find(
        (v) => v.isActive !== false
      ) ||
      product.variants[0]
    : null;

  const cleanRequestedColor = String(
    selectedColor || ''
  ).trim();

  const cleanRequestedTier = String(
    selectedTier || ''
  ).trim();

  const requestedVariant = findMatchingVariant(
    product,
    cleanRequestedColor,
    cleanRequestedTier
  );

  const resolvedVariant =
    requestedVariant ||
    (!cleanRequestedColor && !cleanRequestedTier
      ? fallbackVariant
      : null);

  const nextColor =
    resolvedVariant?.color || cleanRequestedColor || '';

  const nextTier =
    resolvedVariant?.tier ||
    cleanRequestedTier ||
    (hasVariants ? '' : 'Standard');

  const metrics = resolveItemMetrics(
    product,
    nextColor,
    nextTier
  );

  if (metrics.stock <= 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.OUT_OF_STOCK
    );
  }

  const existingIndex = cart.items.findIndex((item) =>
    isSameCartVariant(
      item,
      product._id,
      metrics.variantId,
      nextColor,
      nextTier
    )
  );

  const maxOrderQty = metrics.maxOrderQuantity || 5;
  const maxLimit = Math.min(
    metrics.stock,
    maxOrderQty
  );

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

    cart.items[existingIndex].quantity = Math.min(
      maxLimit,
      currentQty + addQty
    );

    cart.items[existingIndex].variant = metrics.variantId;
    cart.items[existingIndex].selectedColor = nextColor;
    cart.items[existingIndex].selectedTier = nextTier;
    cart.items[existingIndex].isSelected = true;
  } else {
    if (addQty > maxLimit) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        CART_MESSAGES.maxAddLimit(maxLimit)
      );
    }

    cart.items.push({
      product: product._id,
      variant: metrics.variantId,
      quantity: addQty,
      selectedColor: nextColor,
      selectedTier: nextTier,
      isSelected: true,
    });
  }

  await cart.save();

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $pull: { wishlist: product._id } },
    { returnDocument: 'after' }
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

export const updateCartItemQuantity = async ({
  userId,
  itemId,
  productId,
  action,
  quantity,
}) => {
  if (itemId) {
    validateObjectId(itemId, 'Cart item');
  } else {
    validateObjectId(productId, 'Product');
  }

  const cart = await Cart.findOne({ userId });

  if (!cart) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      CART_MESSAGES.NOT_FOUND
    );
  }

  const itemIndex = itemId
    ? cart.items.findIndex(
        (item) => String(item._id) === String(itemId)
      )
    : cart.items.findIndex(
        (item) =>
          String(item.product) === String(productId) ||
          String(item._id) === String(productId)
      );

  if (itemIndex === -1) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      CART_MESSAGES.ITEM_NOT_FOUND
    );
  }

  const cartItem = cart.items[itemIndex];
  const targetProductId = cartItem.product;

  const rawProduct = await Product.findById(targetProductId)
    .populate('category', 'isListed isBlocked isDeleted')
    .lean();

  const product = await attachVariantsToProduct(rawProduct);

  assertProductAvailable(
    product,
    CART_MESSAGES.UNAVAILABLE_REMOVE
  );

  const metrics = resolveItemMetrics(
    product,
    cartItem.selectedColor,
    cartItem.selectedTier
  );

  if (metrics.stock <= 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.OUT_OF_STOCK_REMOVE
    );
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
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.MIN_QUANTITY
    );
  }

  const maxOrderLimit =
    metrics.maxOrderQuantity || 5;

  if (nextQty > metrics.stock) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.onlyInStock(metrics.stock)
    );
  }

  if (nextQty > maxOrderLimit) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.maxPerOrder(maxOrderLimit)
    );
  }

  cart.items[itemIndex].quantity = nextQty;

  await cart.save();

  return buildCartPayload(userId);
};

// --- Delete Item ---

export const removeCartItem = async ({
  userId,
  itemId,
  productId,
}) => {
  const targetId = itemId || productId;

  validateObjectId(
    targetId,
    itemId ? 'Cart item' : 'Product'
  );

  const cart = await Cart.findOne({ userId })
    .select('items._id items.product')
    .lean();

  const matchesSubdocId = Boolean(
    cart?.items?.some(
      (item) => String(item._id) === String(targetId)
    )
  );

  if (itemId || matchesSubdocId) {
    await Cart.updateOne(
      { userId },
      { $pull: { items: { _id: targetId } } }
    );
  } else {
    await Cart.updateOne(
      { userId },
      { $pull: { items: { product: targetId } } }
    );
  }

  return buildCartPayload(userId);
};

// --- Update Selection ---

export const updateCartSelection = async ({
  userId,
  itemId,
  itemIds,
  selected,
  selectAll,
}) => {
  const cart = await Cart.findOne({ userId });

  if (!cart) {
    return buildCartPayload(userId);
  }

  if (typeof selectAll === 'boolean') {
    cart.items.forEach((item) => {
      item.isSelected = selectAll;
    });
  } else if (Array.isArray(itemIds)) {
    const idSet = new Set(
      itemIds.map((id) => String(id))
    );

    const nextSelected = Boolean(selected);

    cart.items.forEach((item) => {
      if (idSet.has(String(item._id))) {
        item.isSelected = nextSelected;
      }
    });
  } else if (itemId) {
    validateObjectId(itemId, 'Cart item');

    const targetItem = cart.items.find(
      (item) => String(item._id) === String(itemId)
    );

    if (!targetItem) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        CART_MESSAGES.ITEM_NOT_FOUND
      );
    }

    targetItem.isSelected =
      typeof selected === 'boolean'
        ? selected
        : targetItem.isSelected === false;
  }

  await cart.save();

  return buildCartPayload(userId);
};

// --- Delete Selected Items ---

export const removeSelectedCartItems = async ({
  userId,
  itemIds = null,
}) => {
  const cart = await Cart.findOne({ userId })
    .select('items._id items.isSelected')
    .lean();

  if (
    !cart ||
    !Array.isArray(cart.items) ||
    cart.items.length === 0
  ) {
    return buildCartPayload(userId);
  }

  const targetIds =
    Array.isArray(itemIds) && itemIds.length > 0
      ? itemIds.map((id) => String(id))
      : cart.items
          .filter((item) => item.isSelected !== false)
          .map((item) => String(item._id));

  if (targetIds.length > 0) {
    await Cart.updateOne(
      { userId },
      {
        $pull: {
          items: {
            _id: { $in: targetIds },
          },
        },
      }
    );
  }

  return buildCartPayload(userId);
};

// --- Checkout Validation ---

export const validateCartForCheckout = async ({
  userId,
  couponCode = '',
  selectedItemIds = null,
}) => {
  // Fetch active offers for checkout
  const offersMap = await getActiveOffersMap();

  // Pass offersMap to buildCartPayload
  const fullCart = await buildCartPayload(
    userId,
    offersMap
  );

  if (!fullCart.items.length) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.EMPTY
    );
  }

  const hasExplicitIds = Array.isArray(selectedItemIds);

  const selectedIdSet = hasExplicitIds
    ? new Set(
        selectedItemIds.map((id) => String(id))
      )
    : null;

  const selectedItems = hasExplicitIds
    ? fullCart.items.filter(
        (item) => selectedIdSet.has(String(item._id))
      )
    : fullCart.items.filter(
        (item) => item.isSelected !== false
      );

  if (!selectedItems.length) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.NO_ITEMS_SELECTED
    );
  }

  const hasSelectedUnavailable = selectedItems.some(
    (item) =>
      item.isOutOfStock ||
      item.exceedsStock ||
      item.exceedsMaxLimit
  );

  if (hasSelectedUnavailable) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      CART_MESSAGES.UNAVAILABLE_CHECKOUT
    );
  }

  const selectedTotalItems = selectedItems.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 1),
    0
  );

  const selectedSubtotalMrp = selectedItems.reduce(
    (sum, item) =>
      sum + (Number(item.lineMrp) || 0),
    0
  );

  const selectedSubtotalSale = selectedItems.reduce(
    (sum, item) =>
      sum + (Number(item.lineSale) || 0),
    0
  );

  const selectedTotalDiscount = Math.max(
    0,
    selectedSubtotalMrp - selectedSubtotalSale
  );

  const checkoutCart = {
    items: selectedItems,
    totalItems: selectedTotalItems,
    subtotalMrp: selectedSubtotalMrp,
    subtotalSale: selectedSubtotalSale,
    totalDiscount: selectedTotalDiscount,
    hasUnavailableItems: false,
    canCheckout: true,
  };

  let appliedCoupon = null;
  let couponDiscount = 0;
  let discountedSubtotal = checkoutCart.subtotalSale;

  // --- Apply Coupon ---

  if (couponCode && String(couponCode).trim()) {
    const couponResult = await validateCouponForCartItems({
      code: couponCode,
      items: checkoutCart.items,
      subtotalSale: checkoutCart.subtotalSale,
      userId,
    });

    appliedCoupon = couponResult.coupon;
    couponDiscount = couponResult.discountAmount;
    discountedSubtotal = couponResult.finalTotal;
  }

  // Referral rewards (₹100 for new user, ₹200 for referrer) are credited to wallet
  // after the first order is delivered and completes the 7-day return period.
  const referralDiscount = 0;

  // --- Final Checkout Amount ---

  const taxAmount = 0;

  const shippingFee =
    discountedSubtotal >= 1000 ? 0 : 99;

  const finalTotal = Math.max(
    0,
    discountedSubtotal + taxAmount + shippingFee
  );

  return {
    cart: checkoutCart,
    fullCart,
    coupon: appliedCoupon,
    couponDiscount,
    referralDiscount,
    taxAmount,
    shippingFee,
    finalTotal,
  };
};
