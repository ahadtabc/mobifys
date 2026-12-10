// Category Validator: sanitize slugs and validate category payloads

import ApiError from '../utils/ApiError.js';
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
      throw new ApiError(400, 'Category name is required');
    }
    if (cleanName.length < CATEGORY_NAME_MIN || cleanName.length > CATEGORY_NAME_MAX) {
      throw new ApiError(
        400,
        `Category name must be between ${CATEGORY_NAME_MIN} and ${CATEGORY_NAME_MAX} characters`
      );
    }
    cleaned.name = cleanName;
  }

  if (!partial || body.slug !== undefined) {
    const source = body.slug !== undefined && String(body.slug).trim() ? body.slug : cleaned.name;
    const slug = toSlug(source);
    if (!slug) {
      throw new ApiError(400, 'Valid category slug is required');
    }
    cleaned.slug = slug;
  }

  if (body.description !== undefined) {
    const cleanDesc = typeof body.description === 'string' ? body.description.trim() : '';
    if (cleanDesc.length > CATEGORY_DESC_MAX) {
      throw new ApiError(400, `Description must not exceed ${CATEGORY_DESC_MAX} characters`);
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