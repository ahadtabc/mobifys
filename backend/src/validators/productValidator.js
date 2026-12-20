// Product Validator: sanitize and validate product payloads

import ApiError from '../utils/ApiError.js';
import HTTP_STATUS from '../constants/httpStatus.js';
import { PRODUCT_MESSAGES, VALIDATION_MESSAGES } from '../constants/messages.js';
import { normalizeName, validateObjectId } from './authValidator.js';
import { toSlug } from './categoryValidator.js';

export const NO_SPECIAL_CHARS_REGEX = /^[A-Za-z0-9\s]+$/;
export const SKU_REGEX = /^[A-Za-z0-9-]+$/;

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
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PRODUCT_NAME_LENGTH);
    }
    if (!NO_SPECIAL_CHARS_REGEX.test(cleanName)) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PRODUCT_NAME_CHARS);
    }
    cleaned.name = cleanName;
    cleaned.slug = `${toSlug(cleanName)}-${Date.now().toString(36).slice(-4)}`;
  }

  if (body.sku !== undefined) {
    const cleanSku = String(body.sku).trim().toUpperCase();
    if (cleanSku && !SKU_REGEX.test(cleanSku)) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.SKU_INVALID);
    }
    cleaned.sku = cleanSku;
  }

  if (body.brand !== undefined) {
    const cleanBrand = normalizeName(body.brand);
    if (cleanBrand && !NO_SPECIAL_CHARS_REGEX.test(cleanBrand)) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.BRAND_INVALID);
    }
    cleaned.brand = cleanBrand;
  }

  if (!partial || body.category !== undefined) {
    if (!body.category) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.CATEGORY_REQUIRED);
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
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.REGULAR_PRICE_POSITIVE);
    }
    cleaned.regularPrice = regPrice;
  }

  if (!partial || body.salePrice !== undefined) {
    const salePrice = Number(body.salePrice);
    if (!Number.isFinite(salePrice) || salePrice <= 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.SALE_PRICE_POSITIVE);
    }
    cleaned.salePrice = salePrice;
  }

  if (
    cleaned.regularPrice !== undefined &&
    cleaned.salePrice !== undefined &&
    cleaned.salePrice > cleaned.regularPrice
  ) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, PRODUCT_MESSAGES.SALE_EXCEEDS_MRP);
  }

  if (!partial || body.stock !== undefined) {
    const stockNum = Number(body.stock);
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.STOCK_WHOLE_NUMBER);
    }
    cleaned.stock = stockNum;
  }

  if (body.maxOrderQuantity !== undefined) {
    const maxQty = Number(body.maxOrderQuantity);
    if (!Number.isInteger(maxQty) || maxQty < 1 || maxQty > 20) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.MAX_ORDER_QTY_RANGE);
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
        const cleanColor = normalizeName(v.color || '');
        const cleanTier = normalizeName(v.tier || '');
        const cleanVariantSku = String(v.sku || '').trim().toUpperCase();

        if (cleanColor && !NO_SPECIAL_CHARS_REGEX.test(cleanColor)) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantColorChars(cleanColor)
          );
        }
        if (cleanTier && !NO_SPECIAL_CHARS_REGEX.test(cleanTier)) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantTierChars(cleanTier)
          );
        }
        if (cleanVariantSku && !SKU_REGEX.test(cleanVariantSku)) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantSkuInvalid(cleanVariantSku)
          );
        }

        const label = [cleanColor, cleanTier].filter(Boolean).join(' · ') || 'Variant';
        const regPrice =
          v.regularPrice !== undefined && v.regularPrice !== ''
            ? Number(v.regularPrice)
            : (cleaned.regularPrice ?? NaN);
        const sPrice =
          v.salePrice !== undefined && v.salePrice !== ''
            ? Number(v.salePrice)
            : (cleaned.salePrice ?? NaN);

        if (!Number.isFinite(regPrice) || regPrice <= 0) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantMrpPositive(label)
          );
        }
        if (!Number.isFinite(sPrice) || sPrice <= 0) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantSalePositive(label)
          );
        }
        if (sPrice > regPrice) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantSaleExceedsMrp(label)
          );
        }

        const vStock =
          v.stock !== undefined && v.stock !== ''
            ? Number(v.stock)
            : (cleaned.stock ?? 0);
        if (!Number.isInteger(vStock) || vStock < 0) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantStockWholeNumber(label)
          );
        }

        const vMaxQty =
          v.maxOrderQuantity !== undefined && v.maxOrderQuantity !== ''
            ? Number(v.maxOrderQuantity)
            : (cleaned.maxOrderQuantity ?? 5);
        if (!Number.isInteger(vMaxQty) || vMaxQty < 1 || vMaxQty > 20) {
          throw new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            VALIDATION_MESSAGES.variantMaxOrderQtyRange(label)
          );
        }

        return {
          color: cleanColor,
          tier: cleanTier,
          sku: cleanVariantSku,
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