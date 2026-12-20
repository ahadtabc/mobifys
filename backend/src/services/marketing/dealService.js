// Deal Service: manage admin and storefront daily deals

import mongoose from 'mongoose';
import DealOfTheDay from '../../models/DealOfTheDay.js';
import Product from '../../models/Product.js';
import Variant from '../../models/Variant.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { DEAL_MESSAGES } from '../../constants/messages.js';
import { getOrSetCache, invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

const POPULATE_PRODUCT_SELECT =
  'name slug description highlights category regularPrice salePrice discountPercentage images colorImages stock isListed isDeleted';
const POPULATE_VARIANT_SELECT = 'color hex tier sku regularPrice salePrice discountPercentage stock';

// --- Validation & Helpers ---

const computeDiscountPercentage = (regularPrice, dealPrice) => {
  if (!regularPrice || regularPrice <= 0 || dealPrice >= regularPrice) {
    return 0;
  }
  return Math.min(95, Math.max(0, Math.round(((regularPrice - dealPrice) / regularPrice) * 100)));
};

const validateDealPayload = async (payload = {}, existingDeal = null) => {
  const productId = payload.product || existingDeal?.product;
  if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, DEAL_MESSAGES.INVALID_PRODUCT);
  }

  const product = await Product.findOne({ _id: productId, isDeleted: false }).lean();
  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, DEAL_MESSAGES.PRODUCT_NOT_FOUND);
  }

  let selectedVariant = null;
  const rawVariantId =
    payload.variantId !== undefined ? payload.variantId : existingDeal?.variantId;
  if (rawVariantId && mongoose.Types.ObjectId.isValid(rawVariantId)) {
    selectedVariant = await Variant.findOne({
      _id: rawVariantId,
      product: product._id,
      isDeleted: false,
    }).lean();
    if (!selectedVariant) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, DEAL_MESSAGES.VARIANT_NOT_FOUND);
    }
  }

  const regularPrice = Number(
    selectedVariant?.regularPrice || product.regularPrice || product.salePrice || 1
  );
  const rawDealPrice =
    payload.dealPrice !== undefined && payload.dealPrice !== ''
      ? Number(payload.dealPrice)
      : existingDeal?.dealPrice ?? Number(selectedVariant?.salePrice || product.salePrice || regularPrice);

  if (!Number.isFinite(rawDealPrice) || rawDealPrice < 1) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, DEAL_MESSAGES.PRICE_POSITIVE);
  }
  if (rawDealPrice > regularPrice) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, DEAL_MESSAGES.priceExceedsMrp(regularPrice));
  }

  const startsAt = payload.startsAt
    ? new Date(payload.startsAt)
    : existingDeal?.startsAt || new Date();
  const endsAt = payload.endsAt ? new Date(payload.endsAt) : existingDeal?.endsAt;

  if (!endsAt || Number.isNaN(endsAt.getTime())) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, DEAL_MESSAGES.END_DATE_REQUIRED);
  }
  if (Number.isNaN(startsAt.getTime())) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, DEAL_MESSAGES.START_DATE_REQUIRED);
  }
  if (endsAt <= startsAt) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, DEAL_MESSAGES.END_AFTER_START);
  }

  const discountPercentage =
    payload.discountPercentage !== undefined && payload.discountPercentage !== ''
      ? Math.min(95, Math.max(0, Math.round(Number(payload.discountPercentage))))
      : computeDiscountPercentage(regularPrice, rawDealPrice);

  const variantColor = String(
    payload.variantColor ?? selectedVariant?.color ?? existingDeal?.variantColor ?? ''
  ).trim();
  const variantTier = String(
    payload.variantTier ?? selectedVariant?.tier ?? existingDeal?.variantTier ?? ''
  ).trim();
  const variantHex = String(
    payload.variantHex ?? selectedVariant?.hex ?? existingDeal?.variantHex ?? ''
  ).trim();
  const image = String(payload.image ?? existingDeal?.image ?? '').trim();

  return {
    product: product._id,
    variantId: selectedVariant?._id || null,
    variantColor,
    variantTier,
    variantHex,
    image,
    badgeText: String(payload.badgeText ?? existingDeal?.badgeText ?? 'Deal of the Day').trim() || 'Deal of the Day',
    headline: String(payload.headline ?? existingDeal?.headline ?? '').trim(),
    description: String(payload.description ?? existingDeal?.description ?? '').trim(),
    dealPrice: Math.round(rawDealPrice),
    discountPercentage,
    ctaText: String(payload.ctaText ?? existingDeal?.ctaText ?? 'Grab Deal Now').trim() || 'Grab Deal Now',
    startsAt,
    endsAt,
    sortOrder: Number.isFinite(Number(payload.sortOrder))
      ? Number(payload.sortOrder)
      : existingDeal?.sortOrder ?? 0,
    isActive:
      payload.isActive !== undefined
        ? Boolean(payload.isActive)
        : existingDeal?.isActive ?? true,
  };
};

const findPopulatedDealById = (id) =>
  DealOfTheDay.findById(id)
    .populate({ path: 'product', select: POPULATE_PRODUCT_SELECT })
    .populate({ path: 'variantId', select: POPULATE_VARIANT_SELECT })
    .lean();

// --- Admin Read ---
export const listAdminDeals = async () => {
  const deals = await DealOfTheDay.find()
    .populate({ path: 'product', select: POPULATE_PRODUCT_SELECT })
    .populate({ path: 'variantId', select: POPULATE_VARIANT_SELECT })
    .sort({ sortOrder: 1, createdAt: -1 })
    .lean();

  return deals;
};

// --- Create Deal ---
export const createAdminDeal = async (payload) => {
  const validated = await validateDealPayload(payload);
  const created = await DealOfTheDay.create(validated);
  invalidateStorefrontCatalogCache({
    scope: 'deals',
    productIds: validated.product ? [String(validated.product)] : [],
  });
  return findPopulatedDealById(created._id);
};

// --- Update Deal ---
export const updateAdminDeal = async (dealId, payload) => {
  const existing = await DealOfTheDay.findById(dealId);
  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, DEAL_MESSAGES.NOT_FOUND);
  }

  const validated = await validateDealPayload(payload, existing);
  Object.assign(existing, validated);
  await existing.save();
  invalidateStorefrontCatalogCache({
    scope: 'deals',
    productIds: validated.product ? [String(validated.product)] : [],
  });

  return findPopulatedDealById(existing._id);
};

export const toggleAdminDealStatus = async (dealId) => {
  const deal = await DealOfTheDay.findById(dealId);
  if (!deal) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, DEAL_MESSAGES.NOT_FOUND);
  }
  deal.isActive = !deal.isActive;
  await deal.save();
  invalidateStorefrontCatalogCache({
    scope: 'deals',
    productIds: deal.product ? [String(deal.product)] : [],
  });
  return findPopulatedDealById(deal._id);
};

// --- Delete Deal ---
export const deleteAdminDeal = async (dealId) => {
  const deleted = await DealOfTheDay.findByIdAndDelete(dealId);
  if (!deleted) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, DEAL_MESSAGES.NOT_FOUND);
  }
  invalidateStorefrontCatalogCache({
    scope: 'deals',
    productIds: deleted.product ? [String(deleted.product)] : [],
  });
  return deleted;
};

// --- Public Storefront ---
export const listPublicDeals = () =>
  getOrSetCache('storefront:deals', 30000, async () => {
    const now = new Date();
    const deals = await DealOfTheDay.find({
      isActive: true,
      endsAt: { $gt: now },
      $or: [{ startsAt: null }, { startsAt: { $lte: now } }],
    })
      .populate({
        path: 'product',
        select: POPULATE_PRODUCT_SELECT,
        populate: { path: 'category', select: 'isListed isBlocked isDeleted' },
      })
      .populate({ path: 'variantId', select: POPULATE_VARIANT_SELECT })
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    return deals.filter(
      (deal) =>
        deal.product &&
        !deal.product.isDeleted &&
        deal.product.isListed &&
        deal.product.category &&
        !deal.product.category.isDeleted &&
        deal.product.category.isListed &&
        !deal.product.category.isBlocked
    );
  });
