import ApiError from '../utils/ApiError.js';
import { normalizeName, validateObjectId } from './authValidator.js';
import { toSlug } from './categoryValidator.js';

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

export const validateProductPayload = (body = {}, { partial = false } = {}) => {
  const cleaned = {};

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

  if (body.description !== undefined) {
    cleaned.description = typeof body.description === 'string' ? body.description.trim() : '';
  }

  if (body.highlights !== undefined) {
    cleaned.highlights = parseJsonArray(body.highlights, [])
      .map((item) => String(item).trim())
      .filter(Boolean);
  }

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

  if (body.isFeatured !== undefined) {
    cleaned.isFeatured = body.isFeatured === true || body.isFeatured === 'true';
  }

  if (body.isListed !== undefined) {
    cleaned.isListed = body.isListed === true || body.isListed === 'true';
  }

  if (body.variants !== undefined) {
    const rawVariants = parseJsonArray(body.variants, []);
    cleaned.variants = rawVariants
      .filter((v) => v && (v.color || v.tier))
      .map((v) => ({
        color: String(v.color || '').trim(),
        tier: String(v.tier || '').trim(),
        sku: String(v.sku || '').trim().toUpperCase(),
        regularPrice: Number(v.regularPrice) || cleaned.regularPrice || 0,
        salePrice: Number(v.salePrice) || cleaned.salePrice || 0,
        stock: Math.max(0, parseInt(v.stock, 10) || 0),
        isFeatured: Boolean(v.isFeatured),
      }));
  }

  return cleaned;
};