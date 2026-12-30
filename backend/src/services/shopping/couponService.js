// Coupon Service: calculate discounts, validate codes, and manage coupons

import mongoose from 'mongoose';
import Coupon from '../../models/Coupon.js';
import Category from '../../models/Category.js';
import Product from '../../models/Product.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { COUPON_MESSAGES } from '../../constants/messages.js';
import { escapeRegex, parsePagination } from '../../utils/queryHelpers.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

// --- Discount & Filter Helpers ---
const buildActiveCouponFilter = () => {
  const now = new Date();
  return {
    isDeleted: false,
    isActive: true,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  };
};

const doesCouponMatchScope = (coupon, productId, categoryId) => {
  const hasProductScope =
    Array.isArray(coupon.applicableProducts) && coupon.applicableProducts.length > 0;
  const hasCategoryScope =
    Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0;

  if (!hasProductScope && !hasCategoryScope) {
    return true;
  }

  const matchesProduct =
    hasProductScope &&
    coupon.applicableProducts.some((id) => String(id) === String(productId));
  const matchesCategory =
    hasCategoryScope &&
    categoryId &&
    coupon.applicableCategories.some((id) => String(id) === String(categoryId));

  return matchesProduct || matchesCategory;
};

export const calculateCouponDiscount = (coupon, eligibleSubtotal) => {
  const subtotal = Number(eligibleSubtotal) || 0;
  if (!coupon || subtotal <= 0) return 0;

  if (subtotal < (coupon.minOrderAmount || 0)) {
    return 0;
  }

  let discount;
  if (coupon.discountType === 'flat') {
    discount = Number(coupon.discountValue) || 0;
  } else {
    discount = Math.round((subtotal * (Number(coupon.discountValue) || 0)) / 100);
    if (coupon.maxDiscountAmount > 0) {
      discount = Math.min(discount, coupon.maxDiscountAmount);
    }
  }

  return Math.max(0, Math.min(discount, subtotal));
};

// --- Storefront & Cart Validation ---
export const getAvailableCouponsForProduct = async (product) => {
  if (!product?._id) return [];

  const categoryId = product.category?._id || product.category;
  const activeCoupons = await Coupon.find(buildActiveCouponFilter())
    .sort({ createdAt: -1 })
    .lean();

  return activeCoupons.filter((coupon) =>
    doesCouponMatchScope(coupon, product._id, categoryId)
  );
};

export const listStorefrontCoupons = async () =>
  Coupon.find(buildActiveCouponFilter())
    .select(
      'code title description discountType discountValue minOrderAmount maxDiscountAmount expiresAt applicableCategories applicableProducts'
    )
    .sort({ createdAt: -1 })
    .lean();

export const validateCouponForCartItems = async ({ code, items = [], subtotalSale = 0 }) => {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.CODE_REQUIRED);
  }

  const coupon = await Coupon.findOne({
    code: cleanCode,
    isDeleted: false,
  }).lean();

  if (!coupon || !coupon.isActive) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, COUPON_MESSAGES.INVALID_OR_INACTIVE);
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.EXPIRED);
  }

  if (coupon.usageLimit > 0 && (coupon.usageCount || 0) >= coupon.usageLimit) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'This coupon has reached its usage limit');
  }

  const availableItems = items.filter((item) => !item.isOutOfStock && item.isAvailable);
  if (availableItems.length === 0 || subtotalSale <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.ADD_ITEMS_FIRST);
  }

  const hasProductScope = Array.isArray(coupon.applicableProducts) && coupon.applicableProducts.length > 0;
  const hasCategoryScope = Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0;

  let eligibleSubtotal = subtotalSale;
  if (hasProductScope || hasCategoryScope) {
    eligibleSubtotal = availableItems.reduce((sum, item) => {
      const prodId = String(item.product?._id || '');
      const catId = String(item.product?.category?._id || item.product?.category || '');
      if (doesCouponMatchScope(coupon, prodId, catId)) {
        return sum + (Number(item.lineSale) || 0);
      }
      return sum;
    }, 0);

    if (eligibleSubtotal <= 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.NOT_APPLICABLE);
    }
  }

  if (subtotalSale < (coupon.minOrderAmount || 0)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      COUPON_MESSAGES.minOrderRequired(coupon.minOrderAmount, coupon.code)
    );
  }

  const discountAmount = calculateCouponDiscount(coupon, eligibleSubtotal);

  return {
    coupon: {
      _id: coupon._id,
      code: coupon.code,
      title: coupon.title,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscountAmount: coupon.maxDiscountAmount,
    },
    discountAmount,
    finalTotal: Math.max(0, subtotalSale - discountAmount),
  };
};

// --- Validation ---
const parseObjectIdArray = (value) => {
  if (!value) return [];
  const arr = Array.isArray(value) ? value : [value];
  const uniqueIds = new Set();
  arr.forEach((entry) => {
    const rawId = typeof entry === 'object' && entry !== null ? entry._id || entry.id : entry;
    const id = String(rawId || '').trim();
    if (mongoose.Types.ObjectId.isValid(id)) {
      uniqueIds.add(id);
    }
  });
  return Array.from(uniqueIds);
};

const ensureValidScopeRefs = async ({
  applicableCategories = [],
  applicableProducts = [],
}) => {
  if (applicableCategories.length > 0) {
    const validCategories = await Category.find({
      _id: { $in: applicableCategories },
      isDeleted: false,
    })
      .select('_id')
      .lean();
    if (validCategories.length !== applicableCategories.length) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.CATEGORIES_NOT_FOUND);
    }
  }

  if (applicableProducts.length > 0) {
    const validProducts = await Product.find({
      _id: { $in: applicableProducts },
      isDeleted: false,
    })
      .select('_id')
      .lean();
    if (validProducts.length !== applicableProducts.length) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.PRODUCTS_NOT_FOUND);
    }
  }
};

const validateCouponPayload = (body = {}, { partial = false } = {}) => {
  const cleaned = {};

  if (!partial || body.code !== undefined) {
    const cleanCode = String(body.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3 || cleanCode.length > 24) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.INVALID_CODE_FORMAT);
    }
    cleaned.code = cleanCode;
  }

  if (!partial || body.title !== undefined) {
    const cleanTitle = String(body.title || '').trim();
    if (!cleanTitle || cleanTitle.length < 2 || cleanTitle.length > 80) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.INVALID_TITLE_LENGTH);
    }
    cleaned.title = cleanTitle;
  }

  if (body.description !== undefined) {
    cleaned.description = String(body.description || '').trim().slice(0, 200);
  }

  if (!partial || body.discountType !== undefined) {
    const type = body.discountType === 'flat' ? 'flat' : 'percentage';
    cleaned.discountType = type;
  }

  if (!partial || body.discountValue !== undefined) {
    const val = Number(body.discountValue);
    if (!Number.isFinite(val) || val <= 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.DISCOUNT_POSITIVE);
    }
    const targetType = cleaned.discountType || body.discountType || 'percentage';
    if (targetType === 'percentage' && val > 90) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.PERCENTAGE_MAX);
    }
    cleaned.discountValue = val;
  }

  if (body.minOrderAmount !== undefined) {
    const minAmt = Number(body.minOrderAmount);
    if (!Number.isFinite(minAmt) || minAmt < 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.MIN_ORDER_NEGATIVE);
    }
    cleaned.minOrderAmount = minAmt;
  }

  if (body.maxDiscountAmount !== undefined) {
    const maxAmt = Number(body.maxDiscountAmount);
    if (!Number.isFinite(maxAmt) || maxAmt < 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.MAX_DISCOUNT_NEGATIVE);
    }
    cleaned.maxDiscountAmount = maxAmt;
  }

  if (body.usageLimit !== undefined) {
    const limit = Number(body.usageLimit);
    if (!Number.isFinite(limit) || limit < 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Usage limit cannot be negative');
    }
    cleaned.usageLimit = Math.floor(limit);
  }

  if (body.applicableCategories !== undefined) {
    cleaned.applicableCategories = parseObjectIdArray(body.applicableCategories);
  }

  if (body.applicableProducts !== undefined) {
    cleaned.applicableProducts = parseObjectIdArray(body.applicableProducts);
  }

  if (body.expiresAt !== undefined) {
    if (!body.expiresAt) {
      cleaned.expiresAt = null;
    } else {
      const parsed = new Date(body.expiresAt);
      if (Number.isNaN(parsed.getTime())) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.INVALID_EXPIRATION);
      }
      cleaned.expiresAt = parsed;
    }
  }

  if (body.isActive !== undefined) {
    cleaned.isActive = body.isActive === true || body.isActive === 'true';
  }

  return cleaned;
};

// --- Admin List ---
export const listAdminCoupons = async ({ page = 1, limit = 10, search = '' }) => {
  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 100);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';

  const query = { isDeleted: false };
  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    query.$or = [{ code: regex }, { title: regex }, { description: regex }];
  }

  const [totalCoupons, coupons] = await Promise.all([
    Coupon.countDocuments(query),
    Coupon.find(query)
      .populate('applicableCategories', 'name slug')
      .populate('applicableProducts', 'name slug sku salePrice images')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
  ]);

  return {
    coupons,
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(totalCoupons / parsedLimit) || 1,
      totalCoupons,
      limit: parsedLimit,
      showingFrom: totalCoupons === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalCoupons),
    },
  };
};

// --- Admin Create & Update ---
export const createAdminCoupon = async (body) => {
  const validated = validateCouponPayload(body, { partial: false });
  await ensureValidScopeRefs(validated);
  const exists = await Coupon.findOne({ code: validated.code, isDeleted: false }).lean();
  if (exists) {
    throw new ApiError(HTTP_STATUS.CONFLICT, COUPON_MESSAGES.alreadyExists(validated.code));
  }
  const created = await Coupon.create(validated);
  invalidateStorefrontCatalogCache();
  return Coupon.findById(created._id)
    .populate('applicableCategories', 'name slug')
    .populate('applicableProducts', 'name slug sku salePrice images')
    .lean();
};

export const updateAdminCoupon = async (couponId, body) => {
  const coupon = await Coupon.findOne({ _id: couponId, isDeleted: false });
  if (!coupon) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, COUPON_MESSAGES.NOT_FOUND);
  }
  const validated = validateCouponPayload(body, { partial: true });
  await ensureValidScopeRefs(validated);
  if (validated.code && validated.code !== coupon.code) {
    const exists = await Coupon.findOne({
      _id: { $ne: coupon._id },
      code: validated.code,
      isDeleted: false,
    }).lean();
    if (exists) {
      throw new ApiError(HTTP_STATUS.CONFLICT, COUPON_MESSAGES.alreadyExists(validated.code));
    }
  }
  Object.assign(coupon, validated);
  await coupon.save();
  invalidateStorefrontCatalogCache();
  return Coupon.findById(coupon._id)
    .populate('applicableCategories', 'name slug')
    .populate('applicableProducts', 'name slug sku salePrice images')
    .lean();
};

export const toggleAdminCouponStatus = async (couponId) => {
  const coupon = await Coupon.findOne({ _id: couponId, isDeleted: false });
  if (!coupon) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, COUPON_MESSAGES.NOT_FOUND);
  }
  coupon.isActive = !coupon.isActive;
  await coupon.save();
  invalidateStorefrontCatalogCache();
  return coupon;
};

// --- Admin Delete ---
export const softDeleteAdminCoupon = async (couponId) => {
  const coupon = await Coupon.findOne({ _id: couponId, isDeleted: false });
  if (!coupon) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, COUPON_MESSAGES.NOT_FOUND);
  }
  coupon.isDeleted = true;
  coupon.isActive = false;
  await coupon.save();
  invalidateStorefrontCatalogCache();
};
