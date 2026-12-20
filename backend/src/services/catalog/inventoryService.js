// Inventory Service: view and update product and variant stock levels

import mongoose from 'mongoose';
import Category from '../../models/Category.js';
import Product from '../../models/Product.js';
import Variant from '../../models/Variant.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { INVENTORY_MESSAGES, VALIDATION_MESSAGES } from '../../constants/messages.js';
import { normalizeName, validateObjectId } from '../../validators/authValidator.js';
import { NO_SPECIAL_CHARS_REGEX, SKU_REGEX } from '../../validators/productValidator.js';
import {
  attachVariantsToProducts,
  syncProductSummaryFromVariants,
} from './variantService.js';
import {
  buildPaginationMeta,
  buildSearchRegex,
  parsePagination,
} from '../../utils/queryHelpers.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

const INVENTORY_SORT_MAP = {
  stock_asc: { stock: 1, createdAt: -1 },
  stock_desc: { stock: -1, createdAt: -1 },
  latest: { createdAt: -1 },
  name_asc: { name: 1, createdAt: -1 },
  name_desc: { name: -1, createdAt: -1 },
  price_asc: { salePrice: 1, createdAt: -1 },
  price_desc: { salePrice: -1, createdAt: -1 },
};

// --- Filter Builder ---
const buildInventoryFilter = async ({ search, stockFilter, variant, category }) => {
  const filter = { isDeleted: false };

  const cleanCategory = String(category || 'all').trim();
  if (cleanCategory !== 'all' && mongoose.Types.ObjectId.isValid(cleanCategory)) {
    filter.category = cleanCategory;
  }

  const searchRegex = buildSearchRegex(search);
  if (searchRegex) {
    filter.$or = [{ name: searchRegex }, { sku: searchRegex }, { brand: searchRegex }];
  }

  if (stockFilter === 'out-of-stock') {
    filter.stock = { $lte: 0 };
  } else if (stockFilter === 'low-stock') {
    filter.stock = { $gt: 0, $lte: 5 };
  } else if (stockFilter === 'in-stock') {
    filter.stock = { $gt: 5 };
  }

  const cleanVariant = String(variant || 'all').trim();
  if (cleanVariant !== 'all') {
    const tierRegex = buildSearchRegex(cleanVariant, { exact: true });
    const matchingProductIds = await Variant.distinct('product', {
      isDeleted: false,
      tier: tierRegex,
    });
    filter._id = { $in: matchingProductIds };
  }

  return filter;
};

const getInventorySummary = async () => {
  const [totalProducts, outOfStockCount, lowStockCount] = await Promise.all([
    Product.countDocuments({ isDeleted: false }),
    Product.countDocuments({ isDeleted: false, stock: { $lte: 0 } }),
    Product.countDocuments({ isDeleted: false, stock: { $gt: 0, $lte: 5 } }),
  ]);

  return { totalProducts, outOfStockCount, lowStockCount };
};

const loadEnrichedInventoryProductWithSummary = async (productId, fallbackProduct) => {
  const populated = await Product.findById(productId)
    .populate('category', 'name')
    .select('name sku brand category images colorImages stock salePrice isListed createdAt')
    .lean();

  const [[enriched], summary] = await Promise.all([
    attachVariantsToProducts([populated || fallbackProduct.toObject()]),
    getInventorySummary(),
  ]);

  return { product: enriched, summary };
};

// --- List Inventory ---
export const listInventory = async ({
  page = 1,
  limit = 10,
  search = '',
  stockFilter = 'all',
  variant = 'all',
  category = 'all',
  sort = 'stock_asc',
}) => {
  const filter = await buildInventoryFilter({ search, stockFilter, variant, category });
  const { page: currentPage, limit: perPage, skip } = parsePagination(page, limit, 50);
  const cleanSort = typeof sort === 'string' ? sort.trim().toLowerCase() : 'stock_asc';
  const sortOrder = INVENTORY_SORT_MAP[cleanSort] || INVENTORY_SORT_MAP.stock_asc;

  const productsQuery = Product.find(filter)
    .populate('category', 'name')
    .select('name sku brand category images colorImages stock salePrice isListed createdAt')
    .sort(sortOrder)
    .skip(skip)
    .limit(perPage)
    .lean();

  if (cleanSort === 'name_asc' || cleanSort === 'name_desc') {
    productsQuery.collation({ locale: 'en', strength: 2 });
  }

  const [rawProducts, total, summary, rawTiers, rawCategories] = await Promise.all([
    productsQuery,
    Product.countDocuments(filter),
    getInventorySummary(),
    Variant.distinct('tier', { isDeleted: false, tier: { $nin: ['', null] } }),
    Category.find({ isDeleted: false }).select('_id name').sort({ name: 1 }).lean(),
  ]);

  const products = await attachVariantsToProducts(rawProducts);
  const tiers = rawTiers.map((t) => String(t).trim()).filter(Boolean).sort();
  const categories = rawCategories.map((c) => ({ _id: c._id, name: c.name }));

  return {
    products,
    filters: {
      categories,
      tiers,
    },
    summary,
    pagination: buildPaginationMeta(total, currentPage, perPage),
  };
};

// --- Update Stock ---
export const updateInventoryStock = async ({ productId, variantId = null, stock }) => {
  validateObjectId(productId, 'Product');

  const parsedStock = Number(stock);
  if (!Number.isInteger(parsedStock) || parsedStock < 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, INVENTORY_MESSAGES.INVALID_STOCK);
  }

  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, INVENTORY_MESSAGES.PRODUCT_NOT_FOUND);
  }

  if (variantId) {
    validateObjectId(variantId, 'Variant');
    const variant = await Variant.findOneAndUpdate(
      { _id: variantId, product: productId, isDeleted: false },
      { $set: { stock: parsedStock } },
      { returnDocument: 'after' }
    );

    if (!variant) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, INVENTORY_MESSAGES.VARIANT_NOT_FOUND);
    }

    await syncProductSummaryFromVariants(productId);
  } else {
    product.stock = parsedStock;
    await product.save();
  }

  const result = await loadEnrichedInventoryProductWithSummary(productId, product);
  invalidateStorefrontCatalogCache({
    scope: 'inventory',
    productIds: [String(productId)],
  });
  return result;
};

// --- Update Single Variant Details & Color ---
export const updateInventoryVariant = async ({ productId, variantId, payload = {} }) => {
  validateObjectId(productId, 'Product');
  validateObjectId(variantId, 'Variant');

  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, INVENTORY_MESSAGES.PRODUCT_NOT_FOUND);
  }

  const variant = await Variant.findOne({
    _id: variantId,
    product: productId,
    isDeleted: false,
  });
  if (!variant) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, INVENTORY_MESSAGES.VARIANT_NOT_FOUND);
  }

  const prevColor = String(variant.color || '').trim();
  const nextColor =
    payload.color !== undefined ? normalizeName(payload.color) : prevColor;
  const nextTier =
    payload.tier !== undefined ? normalizeName(payload.tier) : String(variant.tier || '').trim();
  const nextHex =
    payload.hex !== undefined ? String(payload.hex || '').trim() : String(variant.hex || '').trim();
  const nextSku =
    payload.sku !== undefined
      ? String(payload.sku || '').trim().toUpperCase()
      : String(variant.sku || '').trim().toUpperCase();

  if (!nextColor && !nextTier) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, INVENTORY_MESSAGES.VARIANT_OPTION_REQUIRED);
  }
  if (nextColor && !NO_SPECIAL_CHARS_REGEX.test(nextColor)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.variantColorChars(nextColor));
  }
  if (nextTier && !NO_SPECIAL_CHARS_REGEX.test(nextTier)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.variantTierChars(nextTier));
  }
  if (nextSku && !SKU_REGEX.test(nextSku)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.variantSkuInvalid(nextSku));
  }

  const label = [nextColor, nextTier].filter(Boolean).join(' · ') || 'Variant';
  const nextRegularPrice =
    payload.regularPrice !== undefined ? Number(payload.regularPrice) : Number(variant.regularPrice);
  const nextSalePrice =
    payload.salePrice !== undefined ? Number(payload.salePrice) : Number(variant.salePrice);
  const nextStock = payload.stock !== undefined ? Number(payload.stock) : Number(variant.stock);
  const nextMaxOrderQty =
    payload.maxOrderQuantity !== undefined
      ? Number(payload.maxOrderQuantity)
      : Number(variant.maxOrderQuantity ?? 5);
  const nextIsActive =
    payload.isActive !== undefined ? Boolean(payload.isActive) : Boolean(variant.isActive);

  if (!Number.isFinite(nextRegularPrice) || nextRegularPrice <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.variantMrpPositive(label));
  }
  if (!Number.isFinite(nextSalePrice) || nextSalePrice <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.variantSalePositive(label));
  }
  if (nextSalePrice > nextRegularPrice) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.variantSaleExceedsMrp(label));
  }
  if (!Number.isInteger(nextStock) || nextStock < 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.variantStockWholeNumber(label));
  }
  if (!Number.isInteger(nextMaxOrderQty) || nextMaxOrderQty < 1 || nextMaxOrderQty > 20) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      VALIDATION_MESSAGES.variantMaxOrderQtyRange(label)
    );
  }

  const siblingVariants = await Variant.find({
    product: productId,
    isDeleted: false,
    _id: { $ne: variantId },
  })
    .select('color tier')
    .lean();

  const hasDuplicateCombo = siblingVariants.some(
    (other) =>
      String(other.color || '').trim().toLowerCase() === nextColor.toLowerCase() &&
      String(other.tier || '').trim().toLowerCase() === nextTier.toLowerCase()
  );
  if (hasDuplicateCombo) {
    throw new ApiError(HTTP_STATUS.CONFLICT, INVENTORY_MESSAGES.VARIANT_DUPLICATE);
  }

  variant.color = nextColor;
  variant.hex = nextHex;
  variant.tier = nextTier;
  variant.sku = nextSku;
  variant.regularPrice = nextRegularPrice;
  variant.salePrice = nextSalePrice;
  variant.stock = nextStock;
  variant.maxOrderQuantity = nextMaxOrderQty;
  variant.isActive = nextIsActive;
  await variant.save();

  let productDirty = false;
  if (Array.isArray(product.colorImages) && product.colorImages.length > 0 && nextColor) {
    const prevLower = prevColor.toLowerCase();
    const nextLower = nextColor.toLowerCase();
    const anotherUsesPrevColor = siblingVariants.some(
      (other) => String(other.color || '').trim().toLowerCase() === prevLower
    );

    const exactNextIdx = product.colorImages.findIndex(
      (g) => String(g?.color || '').trim().toLowerCase() === nextLower
    );

    if (exactNextIdx >= 0 && nextHex && product.colorImages[exactNextIdx].hex !== nextHex) {
      product.colorImages[exactNextIdx].hex = nextHex;
      product.markModified('colorImages');
      productDirty = true;
    } else if (prevLower && prevLower !== nextLower && !anotherUsesPrevColor) {
      const prevIdx = product.colorImages.findIndex(
        (g) => String(g?.color || '').trim().toLowerCase() === prevLower
      );
      if (prevIdx >= 0) {
        product.colorImages[prevIdx].color = nextColor;
        if (nextHex) product.colorImages[prevIdx].hex = nextHex;
        product.markModified('colorImages');
        productDirty = true;
      }
    }
  }

  if (productDirty) {
    await product.save();
  }

  await syncProductSummaryFromVariants(productId);

  const { product: enriched, summary } = await loadEnrichedInventoryProductWithSummary(
    productId,
    product
  );
  invalidateStorefrontCatalogCache({
    scope: 'inventory',
    productIds: [String(productId)],
  });
  return {
    variant: variant.toObject(),
    product: enriched,
    summary,
  };
};