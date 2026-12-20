// Brand Validator: sanitize slugs and validate brand payloads

import ApiError from '../utils/ApiError.js';
import HTTP_STATUS from '../constants/httpStatus.js';
import { VALIDATION_MESSAGES } from '../constants/messages.js';
import { normalizeName } from './authValidator.js';
import { toSlug } from './categoryValidator.js';
import { NO_SPECIAL_CHARS_REGEX } from './productValidator.js';

export const BRAND_NAME_MIN = 2;
export const BRAND_NAME_MAX = 60;
export const BRAND_DESC_MAX = 240;

export const validateBrandPayload = (body = {}, { partial = false } = {}) => {
  const cleaned = {};

  if (!partial || body.name !== undefined) {
    const cleanName = normalizeName(body.name);
    if (!cleanName) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.BRAND_NAME_REQUIRED);
    }
    if (cleanName.length < BRAND_NAME_MIN || cleanName.length > BRAND_NAME_MAX) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        VALIDATION_MESSAGES.brandNameRange(BRAND_NAME_MIN, BRAND_NAME_MAX)
      );
    }
    if (!NO_SPECIAL_CHARS_REGEX.test(cleanName)) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.BRAND_INVALID);
    }
    cleaned.name = cleanName;
  }

  if (!partial || body.slug !== undefined) {
    const source = body.slug !== undefined && String(body.slug).trim() ? body.slug : cleaned.name;
    const slug = toSlug(source);
    if (!slug) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.BRAND_SLUG_REQUIRED);
    }
    cleaned.slug = slug;
  }

  if (body.description !== undefined) {
    const cleanDesc = typeof body.description === 'string' ? body.description.trim() : '';
    if (cleanDesc.length > BRAND_DESC_MAX) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        VALIDATION_MESSAGES.brandDescMax(BRAND_DESC_MAX)
      );
    }
    cleaned.description = cleanDesc;
  }

  if (body.country !== undefined) {
    cleaned.country = typeof body.country === 'string' ? body.country.trim().slice(0, 60) : '';
  }

  if (body.website !== undefined) {
    cleaned.website = typeof body.website === 'string' ? body.website.trim().slice(0, 160) : '';
  }

  if (body.isListed !== undefined) {
    cleaned.isListed = body.isListed === true || body.isListed === 'true';
  }

  return cleaned;
};
