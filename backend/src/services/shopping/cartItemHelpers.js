// Pure helpers for cart variant matching, stock/price resolution, and line-item formatting

import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import {
  applyOfferDiscountToPrice,
  resolveBestOfferForProduct,
} from '../marketing/offerService.js';

export const normalizeToken = (value = '') =>
  String(value || '').trim().toLowerCase();

/**
 * Find the best matching variant for a product given optional color and tier tokens.
 */
export const findMatchingVariant = (product, selectedColor = '', selectedTier = '') => {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  if (variants.length === 0) return null;

  const colorKey = normalizeToken(selectedColor);
  const tierKey = normalizeToken(selectedTier);

  const matchers = [
    colorKey &&
      tierKey &&
      ((v) => normalizeToken(v.color) === colorKey && normalizeToken(v.tier) === tierKey),
    colorKey && ((v) => normalizeToken(v.color) === colorKey && !normalizeToken(v.tier)),
    tierKey && ((v) => normalizeToken(v.tier) === tierKey && !normalizeToken(v.color)),
    colorKey && ((v) => normalizeToken(v.color) === colorKey),
    tierKey && ((v) => normalizeToken(v.tier) === tierKey),
  ].filter(Boolean);

  for (const predicate of matchers) {
    const found = variants.find(predicate);
    if (found) return found;
  }

  return null;
};

export const resolveVariantImage = (product, selectedColor = '') => {
  const colorKey = normalizeToken(selectedColor);

  if (colorKey && Array.isArray(product?.colorImages)) {
    const group = product.colorImages.find(
      (entry) =>
        normalizeToken(entry?.color) === colorKey &&
        Array.isArray(entry?.images) &&
        entry.images.length > 0
    );
    if (group) return group.images[0];
  }

  return product?.images?.[0] || '';
};

export const isSameCartVariant = (item, productId, variantId, color, tier) => {
  if (String(item.product) !== String(productId)) return false;

  if (variantId && item.variant) {
    return String(item.variant) === String(variantId);
  }

  return (
    normalizeToken(item.selectedColor) === normalizeToken(color) &&
    normalizeToken(item.selectedTier) === normalizeToken(tier)
  );
};

export const resolveItemMetrics = (product, selectedColor = '', selectedTier = '') => {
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

export const isProductSellable = (product) =>
  Boolean(
    product &&
      !product.isDeleted &&
      product.isListed &&
      product.category &&
      !product.category.isDeleted &&
      product.category.isListed &&
      !product.category.isBlocked
  );

export const assertProductAvailable = (product, message) => {
  if (!isProductSellable(product)) {
    throw new ApiError(HTTP_STATUS.GONE, message, { code: 'PRODUCT_UNAVAILABLE' });
  }
};

/**
 * Format a single cart item with resolved variant pricing, active offer, and stock flags.
 */
export const formatCartLineItem = (item, productMap, offersMap) => {
  const p = productMap.get(String(item.product._id)) || item.product;
  const metrics = resolveItemMetrics(p, item.selectedColor, item.selectedTier);

  const bestOffer = offersMap ? resolveBestOfferForProduct(p, offersMap) : null;
  const offerResult = bestOffer
    ? applyOfferDiscountToPrice(metrics.salePrice, bestOffer)
    : { effectivePrice: metrics.salePrice, offerDiscount: 0, appliedOffer: null };

  const finalSalePrice = offerResult.effectivePrice;
  const lineMrp = metrics.regularPrice * item.quantity;
  const lineSale = finalSalePrice * item.quantity;

  const isAvailable = isProductSellable(p);
  const isOutOfStock = !isAvailable || metrics.stock <= 0;
  const exceedsStock = isAvailable && item.quantity > metrics.stock;
  const maxOrderQty = metrics.maxOrderQuantity || 5;
  const maxAllowed = Math.max(1, Math.min(metrics.stock || 1, maxOrderQty));
  const exceedsMaxLimit = isAvailable && item.quantity > maxOrderQty;

  return {
    _id: item._id,
    variantId: metrics.variantId,
    image: resolveVariantImage(p, item.selectedColor),
    isSelected: item.isSelected !== false,
    product: {
      ...p,
      salePrice: finalSalePrice,
      baseSalePrice: metrics.salePrice,
      appliedOffer: offerResult.appliedOffer,
      offerDiscount: offerResult.offerDiscount,
      stock: metrics.stock,
      regularPrice: metrics.regularPrice,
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
