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
      if (item.variantId) {
        const updatedVariant = await Variant.findOneAndUpdate(
          {
            _id: item.variantId,
            isDeleted: false,
            isActive: { $ne: false },
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );

        if (!updatedVariant) {
          throw new ApiError(
            HTTP_STATUS.CONFLICT,
            ORDER_MESSAGES.insufficientStock(item.product.name)
          );
        }

        touchedProductIds.add(String(item.product._id));

        decremented.push({
          type: 'variant',
          variantId: item.variantId,
          productId: item.product._id,
          quantity: item.quantity,
        });
      } else {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.product._id,
            isDeleted: false,
            isListed: true,
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );

        if (!updatedProduct) {
          throw new ApiError(
            HTTP_STATUS.CONFLICT,
            ORDER_MESSAGES.insufficientStock(item.product.name)
          );
        }

        decremented.push({
          type: 'product',
          productId: item.product._id,
          quantity: item.quantity,
        });
      }
    }

    for (const productId of touchedProductIds) {
      await syncProductSummaryFromVariants(productId, session);
    }
  } catch (err) {
    await rollbackStockDecrements(decremented, session);
    throw err;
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
