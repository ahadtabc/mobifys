// Order Stock Service: atomic stock deduction, rollback, and restore for order flows

import Product from '../../models/Product.js';
import Variant from '../../models/Variant.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { syncProductSummaryFromVariants } from '../catalog/variantService.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

export const rollbackStockDecrements = async (decremented = [], session = null) => {
  const touchedProductIds = new Set();
  const options = session ? { session } : undefined;
  for (const entry of decremented) {
    if (entry.type === 'variant') {
      await Variant.updateOne(
        { _id: entry.variantId },
        { $inc: { stock: entry.quantity } },
        options
      ).catch(() => {});
      if (entry.productId) {
        touchedProductIds.add(String(entry.productId));
      }
    } else {
      await Product.updateOne(
        { _id: entry.productId },
        { $inc: { stock: entry.quantity } },
        options
      ).catch(() => {});
    }
  }
  for (const productId of touchedProductIds) {
    await syncProductSummaryFromVariants(productId, session).catch(() => {});
  }
};

export const deductStockForCartItems = async (cartItems = [], session = null) => {
  const decremented = [];
  const touchedProductIds = new Set();
  try {
    for (const item of cartItems) {
      const productId = item.product?._id || item.product;
      const productName = item.product?.name || item.name || 'Product';
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) continue;

      if (item.variantId) {
        const updatedVariant = await Variant.findOneAndUpdate(
          {
            _id: item.variantId,
            isDeleted: false,
            isActive: { $ne: false },
            stock: { $gte: qty },
          },
          { $inc: { stock: -qty } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );

        if (!updatedVariant) {
          throw new ApiError(
            HTTP_STATUS.CONFLICT,
            ORDER_MESSAGES.insufficientStock(productName)
          );
        }

        touchedProductIds.add(String(productId));

        decremented.push({
          type: 'variant',
          variantId: item.variantId,
          productId,
          quantity: qty,
        });
      } else if (item.selectedTier || item.selectedColor) {
        const variantFilter = {
          product: productId,
          isDeleted: false,
          isActive: { $ne: false },
          stock: { $gte: qty },
        };
        if (item.selectedTier) variantFilter.tier = item.selectedTier;
        if (item.selectedColor) variantFilter.color = item.selectedColor;

        const updatedVariant = await Variant.findOneAndUpdate(
          variantFilter,
          { $inc: { stock: -qty } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );

        if (!updatedVariant) {
          throw new ApiError(
            HTTP_STATUS.CONFLICT,
            ORDER_MESSAGES.insufficientStock(productName)
          );
        }

        touchedProductIds.add(String(productId));

        decremented.push({
          type: 'variant',
          variantId: updatedVariant._id,
          productId,
          quantity: qty,
        });
      } else {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: productId,
            isDeleted: false,
            isListed: true,
            stock: { $gte: qty },
          },
          { $inc: { stock: -qty } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );

        if (!updatedProduct) {
          throw new ApiError(
            HTTP_STATUS.CONFLICT,
            ORDER_MESSAGES.insufficientStock(productName)
          );
        }

        decremented.push({
          type: 'product',
          productId,
          quantity: qty,
        });
      }
    }

    for (const productId of touchedProductIds) {
      await syncProductSummaryFromVariants(productId, session);
    }

    if (touchedProductIds.size > 0 || decremented.length > 0) {
      invalidateStorefrontCatalogCache({
        scope: 'order',
        productIds: [...new Set(decremented.map((d) => String(d.productId)).filter(Boolean))],
      });
    }
  } catch (err) {
    await rollbackStockDecrements(decremented, session);
    throw err;
  }
};

export const deductStockForOrderItems = deductStockForCartItems;

/**
 * Check current live stock for order items without mutating inventory.
 * Returns a list of items that no longer have enough stock or are unavailable.
 */
export const findUnavailableOrderItems = async (items = []) => {
  const unavailable = [];

  for (const item of items) {
    if (item?.status === 'Cancelled') continue;
    const productId = item.product?._id || item.product;
    const productName = item.product?.name || item.name || 'Product';
    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;

    if (item.variantId) {
      const variant = await Variant.findOne({
        _id: item.variantId,
        isDeleted: false,
        isActive: { $ne: false },
      })
        .select('stock')
        .lean();

      if (!variant || (Number(variant.stock) || 0) < qty) {
        unavailable.push({
          name: productName,
          availableStock: Math.max(0, Number(variant?.stock) || 0),
          requestedQty: qty,
        });
      }
    } else if (item.selectedTier || item.selectedColor) {
      const variantFilter = {
        product: productId,
        isDeleted: false,
        isActive: { $ne: false },
      };
      if (item.selectedTier) variantFilter.tier = item.selectedTier;
      if (item.selectedColor) variantFilter.color = item.selectedColor;

      const variant = await Variant.findOne(variantFilter).select('stock').lean();
      if (!variant || (Number(variant.stock) || 0) < qty) {
        unavailable.push({
          name: productName,
          availableStock: Math.max(0, Number(variant?.stock) || 0),
          requestedQty: qty,
        });
      }
    } else {
      const product = await Product.findOne({
        _id: productId,
        isDeleted: false,
        isListed: true,
      })
        .select('stock')
        .lean();

      if (!product || (Number(product.stock) || 0) < qty) {
        unavailable.push({
          name: productName,
          availableStock: Math.max(0, Number(product?.stock) || 0),
          requestedQty: qty,
        });
      }
    }
  }

  return unavailable;
};

export const assertStockAvailableForOrderItems = async (items = []) => {
  const unavailable = await findUnavailableOrderItems(items);
  if (unavailable.length > 0) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ORDER_MESSAGES.insufficientStock(unavailable[0].name)
    );
  }
};

export const restoreStockForOrderItems = async (items = []) => {
  const touchedVariantProducts = new Set();
  const touchedProductIds = new Set();

  for (const item of items) {
    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;

    if (item.product) {
      touchedProductIds.add(String(item.product));
    }

    if (item.variantId) {
      await Variant.findOneAndUpdate(
        { _id: item.variantId },
        { $inc: { stock: qty } },
        { returnDocument: 'after' }
      );
      if (item.product) {
        touchedVariantProducts.add(String(item.product));
      }
    } else {
      await Product.updateOne(
        { _id: item.product },
        { $inc: { stock: qty } }
      );
    }
  }

  for (const productId of touchedVariantProducts) {
    await syncProductSummaryFromVariants(productId);
  }

  invalidateStorefrontCatalogCache({
    scope: 'order',
    productIds: [...touchedProductIds],
  });
};
