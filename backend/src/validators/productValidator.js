// Product Validator: sanitize and validate product payloads

import ApiError from '../utils/ApiError.js';
import { normalizeName, validateObjectId } from './authValidator.js';
import { toSlug } from './categoryValidator.js';

// --- Parsing Helpers ---
const parseJsonArray = (value, fallback = []) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    }
  }
  return fallback;
};

// --- Payload Validator ---
export const validateProductPayload = (body = {}, { partial = false } = {}) => {
  const cleaned = {};

  // --- Identity & Category ---
  if (!partial || body.name !== undefined) {
    const cleanName = normalizeName(body.name);
    if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
      throw new ApiError(400, 'Product name must be between 2 and 120 characters');
    }
    cleaned.name = cleanName;
    cleaned.slug = `${toSlug(cleanName)}-${Date.now().toString(36).slice(-4)}`;
  }

  if (body.sku !== undefined) {
    cleaned.sku = String(body.sku).trim().toUpperCase();
  }

  if (body.brand !== undefined) {
    cleaned.brand = normalizeName(body.brand);
  }

  if (!partial || body.category !== undefined) {
    if (!body.category) {
      throw new ApiError(400, 'Category is required');
    }
    validateObjectId(body.category, 'Category');
    cleaned.category = body.category;
  }

  // --- Descriptions & Highlights ---
  if (body.description !== undefined) {
    cleaned.description = typeof body.description === 'string' ? body.description.trim() : '';
  }

  if (body.tierDescriptions !== undefined) {
    const rawTierDescriptions = parseJsonArray(body.tierDescriptions, []);
    cleaned.tierDescriptions = rawTierDescriptions
      .filter((entry) => entry && String(entry.tier || '').trim())
      .map((entry) => ({
        tier: String(entry.tier || '').trim(),
        description: String(entry.description || '').trim(),
      }));

    if (!cleaned.description && cleaned.tierDescriptions.length > 0) {
      cleaned.description =
        cleaned.tierDescriptions.find((t) => t.description)?.description || '';
    }
  }

  if (body.highlights !== undefined) {
    cleaned.highlights = parseJsonArray(body.highlights, [])
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

  // --- Pricing & Stock ---
  if (!partial || body.regularPrice !== undefined) {
    const regPrice = Number(body.regularPrice);
    if (!Number.isFinite(regPrice) || regPrice <= 0) {
      throw new ApiError(400, 'Regular price (MRP) must be greater than 0');
    }
    cleaned.regularPrice = regPrice;
  }

  if (!partial || body.salePrice !== undefined) {
    const salePrice = Number(body.salePrice);
    if (!Number.isFinite(salePrice) || salePrice <= 0) {
      throw new ApiError(400, 'Sale price must be greater than 0');
    }
    cleaned.salePrice = salePrice;
  }

  if (
    cleaned.regularPrice !== undefined &&
    cleaned.salePrice !== undefined &&
    cleaned.salePrice > cleaned.regularPrice
  ) {
    throw new ApiError(400, 'Sale price cannot exceed Regular price (MRP)');
  }

  if (!partial || body.stock !== undefined) {
    const stockNum = Number(body.stock);
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      throw new ApiError(400, 'Stock must be a non-negative whole number');
    }
    cleaned.stock = stockNum;
  }

  if (body.maxOrderQuantity !== undefined) {
    const maxQty = Number(body.maxOrderQuantity);
    if (!Number.isInteger(maxQty) || maxQty < 1 || maxQty > 20) {
      throw new ApiError(400, 'Max order quantity must be between 1 and 20');
    }
    cleaned.maxOrderQuantity = maxQty;
  }

  // --- Visibility Flags ---
  if (body.isFeatured !== undefined) {
    cleaned.isFeatured = body.isFeatured === true || body.isFeatured === 'true';
  }

  if (body.isListed !== undefined) {
    cleaned.isListed = body.isListed === true || body.isListed === 'true';
  }

  // --- Variants ---
  if (body.variants !== undefined) {
    const rawVariants = parseJsonArray(body.variants, []);
    cleaned.variants = rawVariants
      .filter((v) => v && (v.color || v.tier))
      .map((v) => {
        const label = [v.color, v.tier].filter(Boolean).join(' · ') || 'Variant';
        const regPrice = Number(v.regularPrice) || cleaned.regularPrice || 0;
        const sPrice = Number(v.salePrice) || cleaned.salePrice || 0;
        if (regPrice > 0 && sPrice > regPrice) {
          throw new ApiError(400, `Variant "${label}" sale price cannot exceed MRP`);
        }

        const vStock =
          v.stock !== undefined && v.stock !== ''
            ? Number(v.stock)
            : (cleaned.stock ?? 0);
        if (!Number.isInteger(vStock) || vStock < 0) {
          throw new ApiError(400, `Variant "${label}" stock must be a non-negative whole number`);
        }

        const vMaxQty =
          v.maxOrderQuantity !== undefined && v.maxOrderQuantity !== ''
            ? Number(v.maxOrderQuantity)
            : (cleaned.maxOrderQuantity ?? 5);
        if (!Number.isInteger(vMaxQty) || vMaxQty < 1 || vMaxQty > 20) {
          throw new ApiError(
            400,
            `Variant "${label}" max order quantity must be between 1 and 20`
          );
        }

        return {
          color: String(v.color || '').trim(),
          tier: String(v.tier || '').trim(),
          sku: String(v.sku || '').trim().toUpperCase(),
          regularPrice: regPrice,
          salePrice: sPrice,
          stock: vStock,
          maxOrderQuantity: vMaxQty,
          isFeatured: Boolean(v.isFeatured),
        };
      });
  }

  return cleaned;
};