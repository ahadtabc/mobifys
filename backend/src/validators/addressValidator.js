// Address Validator: validate and normalize customer shipping address fields

import ApiError from '../utils/ApiError.js';
import HTTP_STATUS from '../constants/httpStatus.js';
import { VALIDATION_MESSAGES } from '../constants/messages.js';
import { normalizeName, validateFullName, validateIndianPhone } from './authValidator.js';

// --- Constants & Patterns ---
export const ADDRESS_LABELS = ['Home', 'Work', 'Other'];
export const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];
export const ADDRESS_MIN_LENGTH = 3;
export const ADDRESS_MAX_LENGTH = 120;
export const STREET_MIN_LENGTH = 3;
export const STREET_MAX_LENGTH = 100;
export const CITY_MIN_LENGTH = 2;
export const CITY_MAX_LENGTH = 50;

const ADDRESS_LINE_REGEX = /^[A-Za-z0-9\s,./#&()-]+$/;
const CITY_REGEX = /^[A-Za-z]+(?:[ .'-][A-Za-z]+)*$/;
const INDIAN_PIN_REGEX = /^[1-9]\d{5}$/;
const REPEATED_CHAR_REGEX = /(.)\1{4,}/;

// --- Field Validators ---
export const validateAddressLine = (value, label = 'Address', min = ADDRESS_MIN_LENGTH, max = ADDRESS_MAX_LENGTH) => {
  const clean = normalizeName(value);
  if (!clean) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.fieldRequired(label));
  }
  if (clean.length < min) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.fieldMin(label, min));
  }
  if (clean.length > max) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.fieldMax(label, max));
  }
  if (!/[A-Za-z]/.test(clean) || !ADDRESS_LINE_REGEX.test(clean) || REPEATED_CHAR_REGEX.test(clean)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.fieldInvalidChars(label));
  }
  return clean;
};

export const validateCityName = (city) => {
  const clean = normalizeName(city);
  if (!clean) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.CITY_REQUIRED);
  }
  if (clean.length < CITY_MIN_LENGTH) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.cityMin(CITY_MIN_LENGTH));
  }
  if (clean.length > CITY_MAX_LENGTH) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.cityMax(CITY_MAX_LENGTH));
  }
  if (!CITY_REGEX.test(clean) || REPEATED_CHAR_REGEX.test(clean)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.CITY_INVALID);
  }
  return clean;
};

export const validateStateName = (state) => {
  const clean = normalizeName(state);
  if (!clean) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.STATE_REQUIRED);
  }
  const matched = INDIAN_STATES.find((item) => item.toLowerCase() === clean.toLowerCase());
  if (!matched) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.STATE_INVALID);
  }
  return matched;
};

export const validateIndianPin = (pin) => {
  const clean = typeof pin === 'string' ? pin.trim() : '';
  if (!clean) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PIN_REQUIRED);
  }
  if (!INDIAN_PIN_REGEX.test(clean) || /^(\d)\1{5}$/.test(clean)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PIN_INVALID);
  }
  return clean;
};

export const validateAddressLabel = (label) => {
  if (label === undefined) return 'Home';
  if (!ADDRESS_LABELS.includes(label)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.ADDRESS_LABEL_INVALID);
  }
  return label;
};

// --- Payload Validation ---
export const validateAddressPayload = (payload, { partial = false } = {}) => {
  const cleaned = {};

  if (!partial || payload.label !== undefined) {
    cleaned.label = validateAddressLabel(payload.label);
  }
  const rawRecipientName =
    payload.recipientName !== undefined ? payload.recipientName : payload.name;
  if (!partial || rawRecipientName !== undefined) {
    cleaned.recipientName = validateFullName(rawRecipientName);
  }
  if (!partial || payload.address !== undefined) {
    cleaned.address = validateAddressLine(
      payload.address,
      'Flat / House / Building',
      ADDRESS_MIN_LENGTH,
      ADDRESS_MAX_LENGTH
    );
  }
  if (!partial || payload.street !== undefined) {
    cleaned.street = validateAddressLine(
      payload.street,
      'Street address',
      STREET_MIN_LENGTH,
      STREET_MAX_LENGTH
    );
  }
  if (!partial || payload.city !== undefined) {
    cleaned.city = validateCityName(payload.city);
  }
  if (!partial || payload.state !== undefined) {
    cleaned.state = validateStateName(payload.state);
  }
  if (!partial || payload.pin !== undefined) {
    cleaned.pin = validateIndianPin(payload.pin);
  }
  if (!partial || payload.phone !== undefined) {
    cleaned.phone = validateIndianPhone(payload.phone);
  }
  if (payload.isDefault !== undefined) {
    cleaned.isDefault = Boolean(payload.isDefault);
  }

  return cleaned;
};
