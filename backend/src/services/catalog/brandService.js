// Brand Service: manage product brands, logos, visibility flags, and sync with product catalog

import mongoose from 'mongoose';
import Brand from '../../models/Brand.js';
import Category from '../../models/Category.js';
import Product from '../../models/Product.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { BRAND_MESSAGES } from '../../constants/messages.js';
import { saveWithSyncedImage } from '../common/r2Service.js';
import { toSlug } from '../../validators/categoryValidator.js';
import { validateBrandPayload } from '../../validators/brandValidator.js';
import { escapeRegex, parsePagination } from '../../utils/queryHelpers.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

// --- Auto-Discover Existing Product Brands ---
const syncBrandsFromProducts = async () => {
  const [productBrands, existingBrands] = await Promise.all([
    Product.aggregate([
      { $match: { isDeleted: false, brand: { $nin: ['', null] } } },
      { $group: { _id: { $toLower: '$brand' }, name: { $first: '$brand' } } },
    ]),
    Brand.find({ isDeleted: false }).select('name slug').lean(),
  ]);

  const existingNames = new Set(existingBrands.map((b) => b.name.toLowerCase()));
  const existingSlugs = new Set(existingBrands.map((b) => b.slug.toLowerCase()));

  const toCreate = [];
  for (const entry of productBrands) {
    const cleanName = String(entry.name || '').trim();
    const lowerName = cleanName.toLowerCase();
    const slug = toSlug(cleanName);
    if (!cleanName || !slug) continue;
    if (existingNames.has(lowerName) || existingSlugs.has(slug)) continue;

    existingNames.add(lowerName);
    existingSlugs.add(slug);
    toCreate.push({
      name: cleanName,
      slug,
      isListed: true,
      isBlocked: false,
      isDeleted: false,
    });
  }

  if (toCreate.length > 0) {
    await Brand.insertMany(toCreate, { ordered: false }).catch(() => {});
  }
};

const BRAND_SORT_MAP = {
  latest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name_asc: { name: 1, createdAt: -1 },
  name_desc: { name: -1, createdAt: -1 },
};

// --- Read ---
export const listAdminBrands = async ({
  page = 1,
  limit = 10,
  search = '',
  status = 'all',
  category = 'all',
  sort = 'latest',
}) => {
  await syncBrandsFromProducts();

  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 100);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';
  const cleanStatus = typeof status === 'string' ? status.toLowerCase() : 'all';
  const cleanCategory = String(category || 'all').trim();
  const cleanSort = typeof sort === 'string' ? sort.trim().toLowerCase() : 'latest';

  const query = { isDeleted: false };

  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    query.$or = [
      { name: regex },
      { slug: regex },
      { description: regex },
      { country: regex },
    ];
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

  if (cleanCategory !== 'all' && mongoose.Types.ObjectId.isValid(cleanCategory)) {
    const categoryBrandNames = await Product.distinct('brand', {
      isDeleted: false,
      category: cleanCategory,
      brand: { $nin: ['', null] },
    });
    const uniqueRegexes = Array.from(
      new Set(categoryBrandNames.map((n) => String(n || '').trim()).filter(Boolean))
    ).map((n) => new RegExp(`^${escapeRegex(n)}$`, 'i'));
    query.name = { $in: uniqueRegexes };
  }

  const sortByCount = cleanSort === 'products_desc' || cleanSort === 'products_asc';
  const dbSort = BRAND_SORT_MAP[cleanSort] || BRAND_SORT_MAP.latest;
  const brandsQuery = Brand.find(query).sort(dbSort);
  if (cleanSort === 'name_asc' || cleanSort === 'name_desc') {
    brandsQuery.collation({ locale: 'en', strength: 2 });
  }
  if (!sortByCount) {
    brandsQuery.skip(skip).limit(parsedLimit);
  }

  const [
    totalBrands,
    brandsRaw,
    totalAll,
    activeCount,
    inactiveCount,
    blockedCount,
    productAgg,
    rawCategories,
  ] = await Promise.all([
    Brand.countDocuments(query),
    brandsQuery.lean(),
    Brand.countDocuments({ isDeleted: false }),
    Brand.countDocuments({ isDeleted: false, isListed: true, isBlocked: { $ne: true } }),
    Brand.countDocuments({ isDeleted: false, isListed: false, isBlocked: { $ne: true } }),
    Brand.countDocuments({ isDeleted: false, isBlocked: true }),
    Product.aggregate([
      { $match: { isDeleted: false, brand: { $nin: ['', null] } } },
      { $group: { _id: { $toLower: '$brand' }, count: { $sum: 1 } } },
    ]),
    Category.find({ isDeleted: false }).select('_id name').sort({ name: 1 }).lean(),
  ]);

  const countMap = new Map(productAgg.map((item) => [item._id, item.count]));
  let enrichedBrands = brandsRaw.map((brand) => ({
    ...brand,
    productCount: countMap.get(brand.name.toLowerCase()) || 0,
  }));

  if (sortByCount) {
    enrichedBrands.sort((a, b) => {
      const diff =
        cleanSort === 'products_desc'
          ? b.productCount - a.productCount
          : a.productCount - b.productCount;
      if (diff !== 0) return diff;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    enrichedBrands = enrichedBrands.slice(skip, skip + parsedLimit);
  }

  const totalPages = Math.ceil(totalBrands / parsedLimit) || 1;

  return {
    brands: enrichedBrands,
    filters: {
      categories: rawCategories.map((c) => ({ _id: c._id, name: c.name })),
    },
    pagination: {
      currentPage: parsedPage,
      totalPages,
      totalBrands,
      limit: parsedLimit,
      showingFrom: totalBrands === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalBrands),
    },
    stats: {
      total: totalAll,
      active: activeCount,
      inactive: inactiveCount,
      blocked: blockedCount,
    },
  };
};

export const getAdminBrandDetails = async ({
  brandId,
  page = 1,
  limit = 8,
  search = '',
}) => {
  const brand = await Brand.findOne({ _id: brandId, isDeleted: false }).lean();
  if (!brand) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, BRAND_MESSAGES.NOT_FOUND);
  }

  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 50);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';

  const productQuery = {
    isDeleted: false,
    brand: new RegExp(`^${escapeRegex(brand.name)}$`, 'i'),
  };
  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    productQuery.$or = [{ name: regex }, { sku: regex }];
  }

  const [totalProducts, products, totalLinked] = await Promise.all([
    Product.countDocuments(productQuery),
    Product.find(productQuery)
      .select('name sku images stock salePrice regularPrice isListed')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Product.countDocuments({
      isDeleted: false,
      brand: new RegExp(`^${escapeRegex(brand.name)}$`, 'i'),
    }),
  ]);

  return {
    brand: { ...brand, productCount: totalLinked },
    products,
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(totalProducts / parsedLimit) || 1,
      totalProducts,
      limit: parsedLimit,
    },
  };
};

// --- Helpers ---
const ensureUniqueBrand = async ({ name, slug, excludeId = null }) => {
  const baseFilter = excludeId ? { _id: { $ne: excludeId }, isDeleted: false } : { isDeleted: false };

  if (name) {
    const nameMatch = await Brand.findOne({
      ...baseFilter,
      name: new RegExp(`^${escapeRegex(name)}$`, 'i'),
    }).lean();
    if (nameMatch) {
      throw new ApiError(HTTP_STATUS.CONFLICT, BRAND_MESSAGES.NAME_EXISTS);
    }
  }

  if (slug) {
    const slugMatch = await Brand.findOne({ ...baseFilter, slug }).lean();
    if (slugMatch) {
      throw new ApiError(HTTP_STATUS.CONFLICT, BRAND_MESSAGES.SLUG_EXISTS);
    }
  }
};

// --- Create ---
export const createAdminBrand = async ({ body, file }) => {
  const cleaned = validateBrandPayload(body);
  await ensureUniqueBrand({ name: cleaned.name, slug: cleaned.slug });

  const brand = await saveWithSyncedImage({
    currentImageUrl: '',
    file,
    folder: 'brands',
    onSave: (logo) =>
      Brand.create({
        ...cleaned,
        logo,
      }),
  });

  invalidateStorefrontCatalogCache();
  return brand.toObject();
};

// --- Update ---
export const updateAdminBrand = async ({ brandId, body, file }) => {
  const brand = await Brand.findOne({ _id: brandId, isDeleted: false });
  if (!brand) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, BRAND_MESSAGES.NOT_FOUND);
  }

  const previousName = brand.name;
  const cleaned = validateBrandPayload(body, { partial: true });

  await ensureUniqueBrand({
    name: cleaned.name && cleaned.name.toLowerCase() !== previousName.toLowerCase() ? cleaned.name : null,
    slug: cleaned.slug && cleaned.slug !== brand.slug ? cleaned.slug : null,
    excludeId: brand._id,
  });

  const removeLogo = body.removeLogo === 'true' || body.removeLogo === true;
  Object.assign(brand, cleaned);
  await saveWithSyncedImage({
    currentImageUrl: brand.logo,
    file,
    removeImage: removeLogo,
    folder: 'brands',
    onSave: async (nextLogo) => {
      brand.logo = nextLogo;
      await brand.save();
    },
  });

  if (cleaned.name && cleaned.name !== previousName) {
    await Product.updateMany(
      { isDeleted: false, brand: new RegExp(`^${escapeRegex(previousName)}$`, 'i') },
      { $set: { brand: cleaned.name } }
    );
  }

  invalidateStorefrontCatalogCache();
  return brand.toObject();
};

export const toggleAdminBrandStatus = async (brandId) => {
  const brand = await Brand.findOne({ _id: brandId, isDeleted: false });
  if (!brand) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, BRAND_MESSAGES.NOT_FOUND);
  }
  if (brand.isBlocked) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, BRAND_MESSAGES.UNBLOCK_BEFORE_STATUS);
  }

  brand.isListed = !brand.isListed;
  await brand.save();
  invalidateStorefrontCatalogCache();
  return brand.toObject();
};

export const toggleAdminBrandBlock = async (brandId) => {
  const brand = await Brand.findOne({ _id: brandId, isDeleted: false });
  if (!brand) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, BRAND_MESSAGES.NOT_FOUND);
  }

  brand.isBlocked = !brand.isBlocked;
  await brand.save();
  invalidateStorefrontCatalogCache();
  return brand.toObject();
};

export const softDeleteAdminBrand = async (brandId) => {
  const brand = await Brand.findOne({ _id: brandId, isDeleted: false });
  if (!brand) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, BRAND_MESSAGES.NOT_FOUND);
  }

  brand.isDeleted = true;
  await brand.save();
  invalidateStorefrontCatalogCache();
};
