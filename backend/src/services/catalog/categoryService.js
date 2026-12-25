// Category Service: manage admin and storefront product categories

import Category from '../../models/Category.js';
import Product from '../../models/Product.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { CATEGORY_MESSAGES } from '../../constants/messages.js';
import { saveWithSyncedImage } from '../common/r2Service.js';
import { validateCategoryPayload } from '../../validators/categoryValidator.js';
import { escapeRegex, parsePagination } from '../../utils/queryHelpers.js';
import {
  getOrSetCache,
  invalidateStorefrontCatalogCache,
} from '../../utils/memoryCache.js';

// --- Read ---
export const listAdminCategories = async ({
  page = 1,
  limit = 10,
  search = '',
  status = 'all',
}) => {
  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 100);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';
  const cleanStatus = typeof status === 'string' ? status.toLowerCase() : 'all';

  const query = { isDeleted: false };

  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    query.$or = [{ name: regex }, { slug: regex }, { description: regex }];
  }

  if (cleanStatus === 'active') {
    query.isListed = true;
    query.isBlocked = { $ne: true };
  } else if (cleanStatus === 'inactive') {
    query.isListed = false;
    query.isBlocked = { $ne: true };
  } else if (cleanStatus === 'blocked') {
    query.isBlocked = true;
  }

  const [totalCategories, categories, totalAll, activeCount, inactiveCount, blockedCount] =
    await Promise.all([
      Category.countDocuments(query),
      Category.find(query).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
      Category.countDocuments({ isDeleted: false }),
      Category.countDocuments({ isDeleted: false, isListed: true, isBlocked: { $ne: true } }),
      Category.countDocuments({ isDeleted: false, isListed: false, isBlocked: { $ne: true } }),
      Category.countDocuments({ isDeleted: false, isBlocked: true }),
    ]);

  const categoryIds = categories.map((cat) => cat._id);
  const productCounts = categoryIds.length
    ? await Product.aggregate([
        { $match: { category: { $in: categoryIds }, isDeleted: false } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ])
    : [];

  const countMap = new Map(productCounts.map((item) => [item._id.toString(), item.count]));
  const enrichedCategories = categories.map((cat) => ({
    ...cat,
    productCount: countMap.get(cat._id.toString()) || 0,
  }));

  const totalPages = Math.ceil(totalCategories / parsedLimit) || 1;

  return {
    categories: enrichedCategories,
    pagination: {
      currentPage: parsedPage,
      totalPages,
      totalCategories,
      limit: parsedLimit,
      showingFrom: totalCategories === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalCategories),
    },
    stats: {
      total: totalAll,
      active: activeCount,
      inactive: inactiveCount,
      blocked: blockedCount,
    },
  };
};

export const getAdminCategoryDetails = async ({
  categoryId,
  page = 1,
  limit = 8,
  search = '',
  stock = 'all',
}) => {
  const category = await Category.findOne({ _id: categoryId, isDeleted: false }).lean();
  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, CATEGORY_MESSAGES.NOT_FOUND);
  }

  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 50);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';

  const productQuery = { category: category._id, isDeleted: false };
  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    productQuery.$or = [{ name: regex }, { sku: regex }];
  }
  if (stock === 'in_stock') {
    productQuery.stock = { $gt: 0 };
  } else if (stock === 'out_of_stock') {
    productQuery.stock = 0;
  }

  const [totalProducts, products, totalLinked] = await Promise.all([
    Product.countDocuments(productQuery),
    Product.find(productQuery).sort({ createdAt: -1 }).skip(skip).limit(parsedLimit).lean(),
    Product.countDocuments({ category: category._id, isDeleted: false }),
  ]);

  return {
    category: { ...category, productCount: totalLinked },
    products,
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(totalProducts / parsedLimit) || 1,
      totalProducts,
      showingFrom: totalProducts === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalProducts),
    },
  };
};

const assertUniqueCategory = async ({ name, slug, excludeId = null }) => {
  const filter = {
    isDeleted: false,
    $or: [
      { name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' } },
      { slug },
    ],
  };
  if (excludeId) {
    filter._id = { $ne: excludeId };
  }
  const existing = await Category.findOne(filter).select('_id name slug').lean();
  if (existing) {
    if (existing.slug === slug) {
      throw new ApiError(HTTP_STATUS.CONFLICT, CATEGORY_MESSAGES.SLUG_EXISTS);
    }
    throw new ApiError(HTTP_STATUS.CONFLICT, CATEGORY_MESSAGES.NAME_EXISTS);
  }
};

// --- Create ---
export const createAdminCategory = async ({ body, file }) => {
  const validated = validateCategoryPayload(body, { partial: false });
  await assertUniqueCategory({ name: validated.name, slug: validated.slug });

  const created = await saveWithSyncedImage({
    currentImageUrl: '',
    file,
    removeImage: false,
    folder: 'categories',
    onSave: (image) =>
      Category.create({
        ...validated,
        image,
      }),
  });
  invalidateStorefrontCatalogCache();
  return created;
};

// --- Update ---
export const updateAdminCategory = async ({ categoryId, body, file }) => {
  const category = await Category.findOne({ _id: categoryId, isDeleted: false });
  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, CATEGORY_MESSAGES.NOT_FOUND);
  }

  const validated = validateCategoryPayload(body, { partial: true });
  const nextName = validated.name ?? category.name;
  const nextSlug = validated.slug ?? category.slug;

  await assertUniqueCategory({ name: nextName, slug: nextSlug, excludeId: category._id });

  Object.assign(category, validated);
  await saveWithSyncedImage({
    currentImageUrl: category.image,
    file,
    removeImage: body.removeImage === 'true' || body.removeImage === true,
    folder: 'categories',
    onSave: async (nextImage) => {
      category.image = nextImage;
      await category.save();
    },
  });

  invalidateStorefrontCatalogCache();
  return category;
};

export const toggleAdminCategoryStatus = async (categoryId) => {
  const category = await Category.findOne({ _id: categoryId, isDeleted: false });
  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, CATEGORY_MESSAGES.NOT_FOUND);
  }
  if (category.isBlocked) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, CATEGORY_MESSAGES.UNBLOCK_BEFORE_STATUS);
  }

  category.isListed = !category.isListed;
  await category.save();
  invalidateStorefrontCatalogCache();
  return category;
};

export const toggleAdminCategoryBlock = async (categoryId) => {
  const category = await Category.findOne({ _id: categoryId, isDeleted: false });
  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, CATEGORY_MESSAGES.NOT_FOUND);
  }

  category.isBlocked = !category.isBlocked;
  await category.save();
  invalidateStorefrontCatalogCache();
  return category;
};

// --- Delete ---
export const softDeleteAdminCategory = async (categoryId) => {
  const category = await Category.findOne({ _id: categoryId, isDeleted: false });
  if (!category) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, CATEGORY_MESSAGES.NOT_FOUND);
  }

  category.isDeleted = true;
  category.isListed = false;
  await category.save();
  invalidateStorefrontCatalogCache();
};

// --- Storefront Query ---
export const listStorefrontCategories = () =>
  getOrSetCache('storefront:categories', 60000, () =>
    Category.find({
      isDeleted: false,
      isListed: true,
      isBlocked: { $ne: true },
      storefrontIndexing: true,
    })
      .select('_id name slug description image')
      .sort({ createdAt: 1 })
      .lean()
  );