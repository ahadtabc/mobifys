// Inventory Service: view and update product and variant stock levels

import Product from '../../models/Product.js';
import Variant from '../../models/Variant.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { INVENTORY_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { attachVariantsToProducts } from './variantService.js';

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// --- List Inventory ---
export const listInventory = async ({
  page = 1,
  limit = 10,
  search = '',
  stockFilter = 'all',
}) => {
  const filter = { isDeleted: false };

  const cleanSearch = String(search || '').trim();
  if (cleanSearch) {
    const regex = new RegExp(escapeRegex(cleanSearch), 'i');
    filter.$or = [{ name: regex }, { sku: regex }, { brand: regex }];
  }

  if (stockFilter === 'out-of-stock') {
    filter.stock = { $lte: 0 };
  } else if (stockFilter === 'low-stock') {
    filter.stock = { $gt: 0, $lte: 5 };
  } else if (stockFilter === 'in-stock') {
    filter.stock = { $gt: 5 };
  }

  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const perPage = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (currentPage - 1) * perPage;

  const [rawProducts, total, totalProducts, outOfStockCount, lowStockCount] =
    await Promise.all([
      Product.find(filter)
        .populate('category', 'name')
        .select('name sku brand category images stock salePrice isListed createdAt')
        .sort({ stock: 1, createdAt: -1 })
        .skip(skip)
        .limit(perPage)
        .lean(),
      Product.countDocuments(filter),
      Product.countDocuments({ isDeleted: false }),
      Product.countDocuments({ isDeleted: false, stock: { $lte: 0 } }),
      Product.countDocuments({ isDeleted: false, stock: { $gt: 0, $lte: 5 } }),
    ]);

  const products = await attachVariantsToProducts(rawProducts);

  return {
    products,
    summary: {
      totalProducts,
      outOfStockCount,
      lowStockCount,
    },
    pagination: {
      total,
      page: currentPage,
      limit: perPage,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    },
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

    if (variant.isFeatured) {
      product.stock = parsedStock;
      await product.save();
    }
  } else {
    product.stock = parsedStock;
    await product.save();
  }

  const [enriched] = await attachVariantsToProducts([product.toObject()]);
  return enriched;
};