// Offer Service: admin CRUD and best-offer resolution (largest of Product vs Category offer)

import Offer from '../../models/Offer.js';
import Product from '../../models/Product.js';
import Category from '../../models/Category.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

// --- Auto-Inactivate Expired or Limit-Reached Offers ---
export const syncExpiredOffers = async () => {
  const now = new Date();
  const result = await Offer.updateMany(
    {
      isActive: true,
      $or: [
        { endDate: { $lte: now } },
        {
          usageLimit: { $gt: 0 },
          $expr: { $gte: ['$usageCount', '$usageLimit'] },
        },
      ],
    },
    { $set: { isActive: false } }
  );
  if (result.modifiedCount > 0) {
    invalidateStorefrontCatalogCache({ scope: 'offer' });
  }
  return result.modifiedCount;
};

// --- Admin: List All Offers ---
export const listAdminOffers = async ({ status = 'all' } = {}) => {
  await syncExpiredOffers();
  const cleanStatus = String(status || 'all').toLowerCase();
  const query = {};
  if (cleanStatus === 'active') {
    query.isActive = true;
  } else if (cleanStatus === 'inactive') {
    query.isActive = false;
  }

  const [totalAll, totalActive, totalInactive, offers] = await Promise.all([
    Offer.countDocuments(),
    Offer.countDocuments({ isActive: true }),
    Offer.countDocuments({ isActive: false }),
    Offer.find(query)
      .populate('product', 'name sku salePrice')
      .populate('category', 'name')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return {
    offers,
    stats: {
      total: totalAll,
      active: totalActive,
      inactive: totalInactive,
    },
  };
};

// --- Admin: Create Offer ---
export const createAdminOffer = async (payload) => {
  const {
    title,
    type,
    productId = null,
    categoryId = null,
    discountPercentage,
    startDate,
    endDate,
    usageLimit = 0,
    isActive = true,
  } = payload;

  const cleanType = String(type || '').toUpperCase();
  if (!['PRODUCT', 'CATEGORY'].includes(cleanType)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Offer type must be PRODUCT or CATEGORY');
  }

  const pct = Number(discountPercentage);
  if (!Number.isFinite(pct) || pct < 1 || pct > 90) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Discount percentage must be between 1 and 90');
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'End date must be after start date');
  }

  if (cleanType === 'PRODUCT') {
    validateObjectId(productId, 'Product');
    const exists = await Product.exists({ _id: productId, isDeleted: { $ne: true } });
    if (!exists) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Product not found');
  } else {
    validateObjectId(categoryId, 'Category');
    const exists = await Category.exists({ _id: categoryId, isDeleted: { $ne: true } });
    if (!exists) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Category not found');
  }

  const parsedUsageLimit =
    usageLimit === '' || usageLimit === null || usageLimit === undefined
      ? 0
      : Number(usageLimit);
  if (!Number.isInteger(parsedUsageLimit) || parsedUsageLimit < 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Usage limit must be 0 or a positive whole number');
  }

  const offer = await Offer.create({
    title: String(title || '').trim(),
    type: cleanType,
    product: cleanType === 'PRODUCT' ? productId : null,
    category: cleanType === 'CATEGORY' ? categoryId : null,
    discountPercentage: pct,
    startDate: start,
    endDate: end,
    usageLimit: parsedUsageLimit,
    isActive: Boolean(isActive),
  });

  invalidateStorefrontCatalogCache({ scope: 'offer' });
  return offer;
};

// --- Admin: Toggle Active / Delete Offer ---
export const toggleAdminOfferStatus = async (offerId) => {
  validateObjectId(offerId, 'Offer');
  const offer = await Offer.findById(offerId);
  if (!offer) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Offer not found');

  if (!offer.isActive) {
    const now = new Date();
    if (offer.endDate && offer.endDate <= now) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Cannot activate an expired offer.'
      );
    }
    if ((offer.usageLimit || 0) > 0 && (offer.usageCount || 0) >= offer.usageLimit) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Cannot activate an offer that has reached its usage limit.'
      );
    }
  }

  offer.isActive = !offer.isActive;
  await offer.save();
  invalidateStorefrontCatalogCache({ scope: 'offer' });
  return offer;
};

export const deleteAdminOffer = async (offerId) => {
  validateObjectId(offerId, 'Offer');
  const deleted = await Offer.findByIdAndDelete(offerId);
  if (!deleted) throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Offer not found');

  invalidateStorefrontCatalogCache({ scope: 'offer' });
  return deleted;
};

// --- Storefront & Cart Helper: Pick Largest Discount (Product vs Category) ---
export const getActiveOffersMap = async () => {
  await syncExpiredOffers();
  const now = new Date();
  const activeOffers = await Offer.find({
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now },
  }).lean();

  const productOffers = new Map();
  const categoryOffers = new Map();

  for (const offer of activeOffers) {
    if ((offer.usageLimit || 0) > 0 && (offer.usageCount || 0) >= offer.usageLimit) {
      continue;
    }
    if (offer.type === 'PRODUCT' && offer.product) {
      const key = String(offer.product);
      const prev = productOffers.get(key);
      if (!prev || offer.discountPercentage > prev.discountPercentage) {
        productOffers.set(key, offer);
      }
    } else if (offer.type === 'CATEGORY' && offer.category) {
      const key = String(offer.category);
      const prev = categoryOffers.get(key);
      if (!prev || offer.discountPercentage > prev.discountPercentage) {
        categoryOffers.set(key, offer);
      }
    }
  }

  return { productOffers, categoryOffers };
};

export const resolveBestOfferForProduct = (product, offersMap) => {
  if (!product || !offersMap) return null;

  const productId = String(product._id || product.id || '');
  const categoryId = String(product.category?._id || product.category || '');

  const prodOffer = offersMap.productOffers.get(productId) || null;
  const catOffer = offersMap.categoryOffers.get(categoryId) || null;

  if (!prodOffer && !catOffer) return null;
  if (prodOffer && !catOffer) return prodOffer;
  if (!prodOffer && catOffer) return catOffer;

  // Apply the largest between product offer and category offer
  return prodOffer.discountPercentage >= catOffer.discountPercentage
    ? prodOffer
    : catOffer;
};

export const applyOfferDiscountToPrice = (baseSalePrice, offer) => {
  const price = Number(baseSalePrice || 0);
  if (!offer || price <= 0) {
    return { effectivePrice: price, offerDiscount: 0, appliedOffer: null };
  }

  const offerDiscount = Math.round((price * Number(offer.discountPercentage)) / 100);
  const effectivePrice = Math.max(0, price - offerDiscount);

  return {
    effectivePrice,
    offerDiscount,
    appliedOffer: {
      _id: offer._id,
      title: offer.title,
      type: offer.type,
      discountPercentage: offer.discountPercentage,
    },
  };
};