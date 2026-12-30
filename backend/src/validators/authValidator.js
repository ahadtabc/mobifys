// Auth Validator: normalize and validate common user inputs

import mongoose from 'mongoose';
import ApiError from '../utils/ApiError.js';
import HTTP_STATUS from '../constants/httpStatus.js';
import { VALIDATION_MESSAGES } from '../constants/messages.js';

// --- Constants ---
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 50;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;

const NAME_REGEX = /^[A-Za-z]+(?:[ .'-][A-Za-z]+)*$/;
const EMAIL_REGEX =
  /^[A-Za-z0-9](?:[A-Za-z0-9._%+-]*[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;
const INDIAN_PHONE_REGEX = /^(?:\+91|91|0)?([6-9]\d{9})$/;
const REPEATED_CHAR_REGEX = /(.)\1{4,}/;

// --- Normalization ---
export const normalizeEmail = (email) =>
  typeof email === 'string' ? email.toLowerCase().trim() : '';

export const normalizeName = (name) =>
  typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';

// --- Field Validators ---
export const requireFields = (fields, message = VALIDATION_MESSAGES.REQUIRED_FIELDS) => {
  const missing = fields.some((value) =>
    typeof value === 'string' ? !value.trim() : value === undefined || value === null || value === ''
  );
  if (missing) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, message);
  }
};

export const validateFullName = (name) => {
  const cleanName = normalizeName(name);
  if (!cleanName) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.FULL_NAME_REQUIRED);
  }
  if (cleanName.length < NAME_MIN_LENGTH) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.fullNameMin(NAME_MIN_LENGTH));
  }
  if (cleanName.length > NAME_MAX_LENGTH) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.fullNameMax(NAME_MAX_LENGTH));
  }
  if (!NAME_REGEX.test(cleanName) || REPEATED_CHAR_REGEX.test(cleanName) || (cleanName.match(/[A-Za-z]/g) || []).length < 2) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      VALIDATION_MESSAGES.FULL_NAME_INVALID
    );
  }
  return cleanName;
};

export const validateEmailAddress = (email) => {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.EMAIL_REQUIRED);
  }
  if (cleanEmail.length > 100 || cleanEmail.includes('..') || !EMAIL_REGEX.test(cleanEmail)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.EMAIL_INVALID);
  }
  return cleanEmail;
};

export const validateIndianPhone = (phone) => {
  if (typeof phone !== 'string' || !phone.trim()) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PHONE_REQUIRED);
  }
  const compact = phone.replace(/[\s()-]/g, '');
  const match = compact.match(INDIAN_PHONE_REGEX);
  if (!match || /^(\d)\1{9}$/.test(match[1])) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      VALIDATION_MESSAGES.PHONE_INVALID
    );
  }
  return `+91 ${match[1]}`;
};

// --- Password & ID Validators ---
export const validatePasswordPair = (password, confirmPassword, minLength = PASSWORD_MIN_LENGTH) => {
  if (password !== confirmPassword) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PASSWORDS_MISMATCH);
  }
  if (typeof password !== 'string' || password.length < minLength) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.passwordMin(minLength));
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.passwordMax(PASSWORD_MAX_LENGTH));
  }
};

export const validateStrongPassword = (password, confirmPassword) => {
  validatePasswordPair(password, confirmPassword, PASSWORD_MIN_LENGTH);

  if (/\s/.test(password)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PASSWORD_SPACES);
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PASSWORD_CASE);
  }
  if (!/[0-9]/.test(password)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PASSWORD_NUMBER);
  }
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.PASSWORD_SYMBOL);
  }
};

export const validateObjectId = (id, label = 'Resource') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, VALIDATION_MESSAGES.invalidObjectId(label));
  }
};
