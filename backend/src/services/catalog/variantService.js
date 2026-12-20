// Variant Service: prepare, sync, attach and soft-delete product variants

import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import Variant, { computeDiscountPercentage, toSkuToken } from '../../models/Variant.js';
import { escapeRegex } from '../../utils/queryHelpers.js';

// --- Helpers ---

const buildColorHexMap = (colorImages = []) => {
  const map = new Map();
  if (!Array.isArray(colorImages)) return map;
  colorImages.forEach((group) => {
    const key = String(group?.color || '').trim().toLowerCase();
    const hex = String(group?.hex || '').trim();
    if (key && hex && !map.has(key)) {
      map.set(key, hex);
    }
  });
  return map;
};

// --- Prepare & Sync Variants ---
export const prepareVariantDocs = ({
  productId,
  baseSku = '',
  variants = [],
  colorImages = [],
}) => {
  if (!Array.isArray(variants) || variants.length === 0) {
    return [];
  }

  const colorHexMap = buildColorHexMap(colorImages);
  const usedSkus = new Set(
    variants
      .map((v) => (v?.sku ? String(v.sku).trim().toUpperCase() : ''))
      .filter(Boolean)
  );

  return variants.map((variant) => {
    const color = String(variant.color || '').trim();
    const tier = String(variant.tier || '').trim();
    let sku = String(variant.sku || '').trim().toUpperCase();

    if (!sku) {
      const parts = [baseSku, toSkuToken(color), toSkuToken(tier)].filter(Boolean);
      const baseCode = parts.join('-') || String(baseSku || 'VAR');
      let candidate = baseCode;
      let suffix = 2;
      while (usedSkus.has(candidate)) {
        candidate = `${baseCode}-${suffix}`;
        suffix += 1;
      }
      usedSkus.add(candidate);
      sku = candidate;
    }

    const regularPrice = Number(variant.regularPrice) || 0;
    const salePrice = Number(variant.salePrice) || 0;
    const hex =
      String(variant.hex || '').trim() ||
      colorHexMap.get(color.toLowerCase()) ||
      '';

    const doc = {
      product: productId,
      color,
      hex,
      tier,
      sku,
      regularPrice,
      salePrice,
      discountPercentage: computeDiscountPercentage(regularPrice, salePrice),
      stock: Number.isInteger(Number(variant.stock)) ? Number(variant.stock) : 0,
      maxOrderQuantity: Number.isInteger(Number(variant.maxOrderQuantity))
        ? Number(variant.maxOrderQuantity)
        : 5,
      isFeatured: Boolean(variant.isFeatured),
      isActive: variant.isActive !== undefined ? Boolean(variant.isActive) : true,
      isDeleted: Boolean(variant.isDeleted),
    };

    if (variant._id && mongoose.Types.ObjectId.isValid(variant._id)) {
      doc._id = new mongoose.Types.ObjectId(variant._id);
    }

    return doc;
  });
};

export const syncProductVariants = async ({
  productId,
  baseSku = '',
  variants = [],
  colorImages = [],
}) => {
  const docsToInsert = prepareVariantDocs({
    productId,
    baseSku,
    variants,
    colorImages,
  });

  await Variant.deleteMany({ product: productId });

  if (docsToInsert.length === 0) {
    return [];
  }

  const inserted = await Variant.insertMany(docsToInsert);
  return inserted.map((doc) => doc.toObject());
};

// --- Attach Variants ---
export const attachVariantsToProducts = async (products = []) => {
  if (!Array.isArray(products) || products.length === 0) {
    return [];
  }

  const productIds = products.map((p) => p?._id).filter(Boolean);
  if (productIds.length === 0) {
    return products;
  }

  const variantDocs = await Variant.find({
    product: { $in: productIds },
    isDeleted: false,
  })
    .sort({ isFeatured: -1, createdAt: 1 })
    .lean();

  const variantsByProduct = new Map();
  variantDocs.forEach((variant) => {
    const key = String(variant.product);
    if (!variantsByProduct.has(key)) {
      variantsByProduct.set(key, []);
    }
    variantsByProduct.get(key).push(variant);
  });

  return products.map((product) => {
    if (!product) return product;
    const key = String(product._id);
    const collectionVariants = variantsByProduct.get(key);

    if (collectionVariants && collectionVariants.length > 0) {
      return { ...product, variants: collectionVariants };
    }

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      return product;
    }

    return { ...product, variants: [] };
  });
};

export const attachVariantsToProduct = async (product) => {
  if (!product) return null;
  const [withVariants] = await attachVariantsToProducts([product]);
  return withVariants;
};

// --- Delete & Query ---
export const softDeleteVariantsForProduct = async (productId) => {
  await Variant.updateMany(
    { product: productId },
    { $set: { isDeleted: true, isActive: false } }
  );
};

export const findProductIdsByTier = async (tier) => {
  const cleanTier = String(tier || '').trim();
  if (!cleanTier) return [];

  return Variant.distinct('product', {
    isDeleted: false,
    isActive: true,
    tier: {
      $regex: `^${escapeRegex(cleanTier)}$`,
      $options: 'i',
    },
  });
};

export const syncProductSummaryFromVariants = async (productId, session = null) => {
  if (!productId || !mongoose.Types.ObjectId.isValid(productId)) return null;

  const variants = await Variant.find({ product: productId, isDeleted: false }, null, {
    session: session || undefined,
  })
    .sort({ isFeatured: -1, createdAt: 1 })
    .lean();

  if (variants.length === 0) return null;

  const activeVariants = variants.filter((v) => v.isActive !== false);
  const featuredActive = activeVariants.find((v) => v.isFeatured);
  const firstActiveWithStock = activeVariants.find((v) => (Number(v.stock) || 0) > 0);
  const primaryPriceVariant = featuredActive || activeVariants[0] || variants[0];

  const syncedStock =
    featuredActive && (Number(featuredActive.stock) || 0) > 0
      ? Number(featuredActive.stock)
      : firstActiveWithStock
        ? Number(firstActiveWithStock.stock)
        : 0;

  const updates = { stock: syncedStock };
  if (primaryPriceVariant) {
    if (Number(primaryPriceVariant.regularPrice) > 0) {
      updates.regularPrice = Number(primaryPriceVariant.regularPrice);
    }
    if (Number(primaryPriceVariant.salePrice) > 0) {
      updates.salePrice = Number(primaryPriceVariant.salePrice);
    }
    if (primaryPriceVariant.discountPercentage !== undefined) {
      updates.discountPercentage = Number(primaryPriceVariant.discountPercentage) || 0;
    }
    if (Number(primaryPriceVariant.maxOrderQuantity) > 0) {
      updates.maxOrderQuantity = Number(primaryPriceVariant.maxOrderQuantity);
    }
  }

  await Product.updateOne(
    { _id: productId },
    { $set: updates },
    session ? { session } : undefined
  );
  return updates;
};
