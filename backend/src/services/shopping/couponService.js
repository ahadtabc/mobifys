// Coupon Service: calculate discounts, validate codes, and manage coupons

import mongoose from 'mongoose';
import Coupon from '../../models/Coupon.js';
import Category from '../../models/Category.js';
import Order from '../../models/Order.js';
import Product from '../../models/Product.js';
import User from '../../models/User.js';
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
    $and: [
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      { $or: [{ usageLimit: 0 }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] },
    ],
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

const WELCOME_COUPON_CODE = 'WEL05';
const WELCOME_COUPON_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const ensureWelcomeCouponExists = async () => {
  const existing = await Coupon.findOne({
    code: WELCOME_COUPON_CODE,
    isDeleted: false,
  })
    .select('_id createdAt')
    .lean();

  if (existing) return existing;

  try {
    const created = await Coupon.create({
      code: WELCOME_COUPON_CODE,
      title: 'Welcome Offer — 5% Off First Order',
      description: 'Exclusive 5% discount for new users on their first order.',
      discountType: 'percentage',
      discountValue: 5,
      minOrderAmount: 0,
      maxDiscountAmount: 0,
      applicableCategories: [],
      applicableProducts: [],
      expiresAt: null,
      usageLimit: 0,
      firstOrderOnly: true,
      isActive: true,
      isDeleted: false,
    });
    return created.toObject();
  } catch (err) {
    if (err?.code !== 11000) throw err;
    return Coupon.findOne({
      code: WELCOME_COUPON_CODE,
      isDeleted: false,
    })
      .select('_id createdAt')
      .lean();
  }
};

const isUserEligibleForWelcomeCoupon = async (userId, welcomeCreatedAt = null) => {
  if (!userId) return false;
  const [existingOrder, user] = await Promise.all([
    Order.exists({ user: userId, paymentStatus: { $ne: 'Failed' } }),
    User.findById(userId).select('createdAt').lean(),
  ]);
  if (existingOrder) return false;
  if (!user?.createdAt) return false;
  const userCreatedMs = new Date(user.createdAt).getTime();
  if (welcomeCreatedAt && userCreatedMs < new Date(welcomeCreatedAt).getTime()) {
    return false;
  }
  if (Date.now() - userCreatedMs > WELCOME_COUPON_TTL_MS) {
    return false;
  }
  return true;
};

// --- Storefront & Cart Validation ---
export const getAvailableCouponsForProduct = async (product) => {
  if (!product?._id) return [];

  await syncExpiredCoupons();
  const categoryId = product.category?._id || product.category;
  const activeCoupons = await Coupon.find(buildActiveCouponFilter())
    .sort({ createdAt: -1 })
    .lean();

  return activeCoupons.filter(
    (coupon) =>
      !coupon.firstOrderOnly &&
      coupon.code !== WELCOME_COUPON_CODE &&
      doesCouponMatchScope(coupon, product._id, categoryId)
  );
};

export const listStorefrontCoupons = async (userId = null) => {
  await syncExpiredCoupons();
  const welcomeCoupon = await ensureWelcomeCouponExists();

  const coupons = await Coupon.find(buildActiveCouponFilter())
    .select(
      'code title description discountType discountValue minOrderAmount maxDiscountAmount expiresAt applicableCategories applicableProducts firstOrderOnly createdAt'
    )
    .sort({ createdAt: -1 })
    .lean();

  if (!userId) {
    return coupons.filter(
      (coupon) => !coupon.firstOrderOnly && coupon.code !== WELCOME_COUPON_CODE
    );
  }

  const isEligible = await isUserEligibleForWelcomeCoupon(userId, welcomeCoupon?.createdAt);
  if (isEligible) return coupons;

  return coupons.filter(
    (coupon) => !coupon.firstOrderOnly && coupon.code !== WELCOME_COUPON_CODE
  );
};

const MAX_STACKED_COUPON_PERCENT = 25;

const parseCouponCodes = (codeInput) => {
  const rawList = Array.isArray(codeInput)
    ? codeInput
    : String(codeInput || '').split(/[,+]/);
  const unique = [];
  for (const entry of rawList) {
    const clean = String(entry || '').trim().toUpperCase();
    if (clean && !unique.includes(clean)) {
      unique.push(clean);
    }
  }
  return unique;
};

const validateSingleCouponForCart = async ({
  cleanCode,
  availableItems,
  subtotalSale,
  userId,
}) => {
  if (cleanCode === WELCOME_COUPON_CODE) {
    await ensureWelcomeCouponExists();
  }

  const coupon = await Coupon.findOne({
    code: cleanCode,
    isDeleted: false,
  }).lean();

  if (!coupon || !coupon.isActive) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, COUPON_MESSAGES.INVALID_OR_INACTIVE);
  }

  if (coupon.firstOrderOnly || coupon.code === WELCOME_COUPON_CODE) {
    if (!userId || !(await isUserEligibleForWelcomeCoupon(userId, coupon.createdAt))) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `${coupon.code} is valid only for new users on their first order`
      );
    }
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.EXPIRED);
  }

  if (coupon.usageLimit > 0 && (coupon.usageCount || 0) >= coupon.usageLimit) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'This coupon has reached its usage limit');
  }

  if (userId) {
    const alreadyUsedByUser = await Order.exists({
      user: userId,
      status: { $ne: 'Cancelled' },
      paymentStatus: { $ne: 'Failed' },
      'coupon.code': new RegExp(`(^|[,+\\s])${escapeRegex(cleanCode)}($|[,+\\s])`, 'i'),
    });
    if (alreadyUsedByUser) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `You have already used coupon ${coupon.code}`
      );
    }
  }

  const hasProductScope =
    Array.isArray(coupon.applicableProducts) && coupon.applicableProducts.length > 0;
  const hasCategoryScope =
    Array.isArray(coupon.applicableCategories) && coupon.applicableCategories.length > 0;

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

  if (eligibleSubtotal < (coupon.minOrderAmount || 0)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      COUPON_MESSAGES.minOrderRequired(coupon.minOrderAmount, coupon.code)
    );
  }

  const discountAmount = calculateCouponDiscount(coupon, eligibleSubtotal);

  return {
    coupon,
    couponSummary: {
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
  };
};

export const validateCouponForCartItems = async ({
  code,
  items = [],
  subtotalSale = 0,
  userId = null,
}) => {
  const codes = parseCouponCodes(code);
  if (codes.length === 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.CODE_REQUIRED);
  }

  if (codes.length > 2) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'You can combine at most 2 coupons (WEL05 + 1 promo coupon)'
    );
  }

  if (codes.length === 2 && !codes.includes(WELCOME_COUPON_CODE)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Only WEL05 can be combined with another promo coupon'
    );
  }

  const availableItems = items.filter((item) => !item.isOutOfStock && item.isAvailable);
  if (availableItems.length === 0 || subtotalSale <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, COUPON_MESSAGES.ADD_ITEMS_FIRST);
  }

  const results = [];
  for (const cleanCode of codes) {
    const res = await validateSingleCouponForCart({
      cleanCode,
      availableItems,
      subtotalSale,
      userId,
    });
    results.push(res);
  }

  if (results.length === 1) {
    const single = results[0];
    return {
      coupon: {
        ...single.couponSummary,
        codes: [single.coupon.code],
        _ids: [single.coupon._id],
      },
      coupons: [single.couponSummary],
      discountAmount: single.discountAmount,
      finalTotal: Math.max(0, subtotalSale - single.discountAmount),
    };
  }

  const welcomeRes =
    results.find((r) => r.coupon.code === WELCOME_COUPON_CODE) || results[0];
  const otherRes = results.find((r) => r !== welcomeRes) || results[1];

  const rawCombinedDiscount = welcomeRes.discountAmount + otherRes.discountAmount;
  const maxCombinedCap = Math.round((subtotalSale * MAX_STACKED_COUPON_PERCENT) / 100);
  const combinedDiscount = Math.max(
    0,
    Math.min(rawCombinedDiscount, maxCombinedCap, subtotalSale)
  );

  return {
    coupon: {
      _id: otherRes.coupon._id,
      _ids: [welcomeRes.coupon._id, otherRes.coupon._id],
      code: `${welcomeRes.coupon.code} + ${otherRes.coupon.code}`,
      codes: [welcomeRes.coupon.code, otherRes.coupon.code],
      title: `${welcomeRes.coupon.code} + ${otherRes.coupon.code} (Max 25% cap)`,
      description: otherRes.coupon.description || welcomeRes.coupon.description,
      discountType: otherRes.coupon.discountType,
      discountValue: otherRes.coupon.discountValue,
      minOrderAmount: otherRes.coupon.minOrderAmount,
      maxDiscountAmount: otherRes.coupon.maxDiscountAmount,
      isStackedWithWelcome: true,
      isCappedAt25Percent: rawCombinedDiscount > maxCombinedCap,
    },
    coupons: [welcomeRes.couponSummary, otherRes.couponSummary],
    discountAmount: combinedDiscount,
    finalTotal: Math.max(0, subtotalSale - combinedDiscount),
    isCappedAt25Percent: rawCombinedDiscount > maxCombinedCap,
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

// --- Auto-Inactivate Expired or Limit-Reached Coupons ---
export const syncExpiredCoupons = async () => {
  const now = new Date();
  const result = await Coupon.updateMany(
    {
      isDeleted: false,
      isActive: true,
      $or: [
        { expiresAt: { $ne: null, $lte: now } },
        {
          usageLimit: { $gt: 0 },
          $expr: { $gte: ['$usageCount', '$usageLimit'] },
        },
      ],
    },
    { $set: { isActive: false } }
  );
  if (result.modifiedCount > 0) {
    invalidateStorefrontCatalogCache();
  }
  return result.modifiedCount;
};

// --- Admin List ---
export const listAdminCoupons = async ({ page = 1, limit = 10, search = '', status = 'all' }) => {
  await syncExpiredCoupons();
  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 100);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';
  const cleanStatus = String(status || 'all').toLowerCase();

  const query = { isDeleted: false };
  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    query.$or = [{ code: regex }, { title: regex }, { description: regex }];
  }
  if (cleanStatus === 'active') {
    query.isActive = true;
  } else if (cleanStatus === 'inactive') {
    query.isActive = false;
  }

  const [totalAll, totalActive, totalInactive, totalCoupons, coupons] = await Promise.all([
    Coupon.countDocuments({ isDeleted: false }),
    Coupon.countDocuments({ isDeleted: false, isActive: true }),
    Coupon.countDocuments({ isDeleted: false, isActive: false }),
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
    stats: {
      total: totalAll,
      active: totalActive,
      inactive: totalInactive,
    },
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
  await syncExpiredCoupons();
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
  if (!coupon.isActive) {
    const now = new Date();
    if (coupon.expiresAt && coupon.expiresAt <= now) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Cannot activate an expired coupon. Extend its expiry date first.'
      );
    }
    if ((coupon.usageLimit || 0) > 0 && (coupon.usageCount || 0) >= coupon.usageLimit) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Cannot activate a coupon that has reached its usage limit.'
      );
    }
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
