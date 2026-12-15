// Category Validator: sanitize slugs and validate category payloads

import ApiError from '../utils/ApiError.js';
import HTTP_STATUS from '../constants/httpStatus.js';
import { VALIDATION_MESSAGES } from '../constants/messages.js';
import { normalizeName } from './authValidator.js';

// --- Constants ---
export const CATEGORY_NAME_MIN = 2;
export const CATEGORY_NAME_MAX = 60;
export const CATEGORY_DESC_MAX = 240;

// --- Slug Helper ---
export const toSlug = (value = '') =>
  value
    .toString()
    .toLowerCase()
    .trim()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

// --- Payload Validator ---
export const validateCategoryPayload = (body = {}, { partial = false } = {}) => {
  const cleaned = {};

  if (!partial || body.name !== undefined) {
    const cleanName = normalizeName(body.name);
    if (!cleanName) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.CATEGORY_NAME_REQUIRED);
    }
    if (cleanName.length < CATEGORY_NAME_MIN || cleanName.length > CATEGORY_NAME_MAX) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        VALIDATION_MESSAGES.categoryNameRange(CATEGORY_NAME_MIN, CATEGORY_NAME_MAX)
      );
    }
    cleaned.name = cleanName;
  }

  if (!partial || body.slug !== undefined) {
    const source = body.slug !== undefined && String(body.slug).trim() ? body.slug : cleaned.name;
    const slug = toSlug(source);
    if (!slug) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.CATEGORY_SLUG_REQUIRED);
    }
    cleaned.slug = slug;
  }

  if (body.description !== undefined) {
    const cleanDesc = typeof body.description === 'string' ? body.description.trim() : '';
    if (cleanDesc.length > CATEGORY_DESC_MAX) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        VALIDATION_MESSAGES.categoryDescMax(CATEGORY_DESC_MAX)
      );
    }
    cleaned.description = cleanDesc;
  }

  if (body.isListed !== undefined) {
    cleaned.isListed = body.isListed === true || body.isListed === 'true';
  }

  if (body.storefrontIndexing !== undefined) {
    cleaned.storefrontIndexing =
      body.storefrontIndexing === true || body.storefrontIndexing === 'true';
  }

  return cleaned;
};