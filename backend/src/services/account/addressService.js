// Account Address Service: manage user addresses and PIN lookups

import Address from '../../models/Address.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ADDRESS_MESSAGES } from '../../constants/messages.js';
import { INDIAN_STATES } from '../../validators/addressValidator.js';

// --- Constants & Helpers ---
const POSTAL_PINCODE_API_BASE = 'https://api.postalpincode.in/pincode';
const POSTAL_LOOKUP_TIMEOUT_MS = 6000;

const STATE_ALIASES = {
  'andaman & nicobar islands': 'Andaman and Nicobar Islands',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
  'dadra & nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra & nagar haveli and daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'jammu & kashmir': 'Jammu and Kashmir',
  'nct of delhi': 'Delhi',
  'new delhi': 'Delhi',
  orissa: 'Odisha',
  pondicherry: 'Puducherry',
  uttaranchal: 'Uttarakhand',
  telengana: 'Telangana',
};

const normalizePostalState = (rawState = '') => {
  const clean = String(rawState).trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  const lower = clean.toLowerCase();
  if (STATE_ALIASES[lower]) return STATE_ALIASES[lower];
  const matched = INDIAN_STATES.find((item) => item.toLowerCase() === lower);
  return matched || clean;
};

const normalizePostalCity = (rawCity = '') => {
  const clean = String(rawCity)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean;
};

// --- PIN Code Lookup ---
export const lookupIndianPincode = async (pin) => {
  let response;
  try {
    response = await fetch(`${POSTAL_PINCODE_API_BASE}/${encodeURIComponent(pin)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(POSTAL_LOOKUP_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      ADDRESS_MESSAGES.PIN_SERVICE_UNAVAILABLE
    );
  }

  if (!response.ok) {
    throw new ApiError(
      HTTP_STATUS.BAD_GATEWAY,
      ADDRESS_MESSAGES.PIN_SERVICE_UNREACHABLE
    );
  }

  const payload = await response.json().catch(() => null);
  const entry = Array.isArray(payload) ? payload[0] : null;

  if (!entry || entry.Status !== 'Success' || !Array.isArray(entry.PostOffice) || !entry.PostOffice.length) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ADDRESS_MESSAGES.PIN_RECORDS_NOT_FOUND);
  }

  const primary = entry.PostOffice[0];
  const city = normalizePostalCity(primary.District || primary.Division || primary.Block || primary.Name || '');
  const state = normalizePostalState(primary.State || primary.Circle || '');

  return {
    pin,
    city,
    district: primary.District || '',
    state,
    area: primary.Name || '',
    postOffices: entry.PostOffice.slice(0, 8).map((po) => ({
      name: po.Name || '',
      district: po.District || '',
      state: normalizePostalState(po.State || po.Circle || ''),
    })),
  };
};

// --- Get Addresses ---
export const listUserAddresses = (userId) =>
  Address.find({ userId, status: 'active' })
    .sort({ isDefault: -1, createdAt: -1 })
    .lean();

// --- Create Address ---
export const createUserAddress = async ({
  userId,
  label,
  address,
  street,
  city,
  state,
  pin,
  phone,
  isDefault,
}) => {
  const existingCount = await Address.countDocuments({ userId, status: 'active' });
  const shouldBeDefault = existingCount === 0 ? true : Boolean(isDefault);

  if (shouldBeDefault) {
    await Address.updateMany(
      { userId, status: 'active', isDefault: true },
      { $set: { isDefault: false } }
    );
  }

  return Address.create({
    userId,
    label: label || 'Home',
    address,
    street,
    city,
    state,
    pin,
    phone,
    isDefault: shouldBeDefault,
  });
};

// --- Update Address ---
export const updateUserAddress = async ({ userId, addressId, payload }) => {
  const { label, address, street, city, state, pin, phone, isDefault } = payload;
  const addr = await Address.findOne({ _id: addressId, userId, status: 'active' });

  if (!addr) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ADDRESS_MESSAGES.NOT_FOUND);
  }

  if (isDefault) {
    await Address.updateMany(
      { userId, status: 'active', isDefault: true },
      { $set: { isDefault: false } }
    );
    addr.isDefault = true;
  }

  if (label !== undefined) addr.label = label;
  if (address !== undefined) addr.address = address;
  if (street !== undefined) addr.street = street;
  if (city !== undefined) addr.city = city;
  if (state !== undefined) addr.state = state;
  if (pin !== undefined) addr.pin = pin;
  if (phone !== undefined) addr.phone = phone;

  await addr.save();
  return addr;
};

// --- Delete Address ---
export const softDeleteUserAddress = async ({ userId, addressId }) => {
  const addr = await Address.findOne({ _id: addressId, userId, status: 'active' });

  if (!addr) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ADDRESS_MESSAGES.NOT_FOUND);
  }

  const wasDefault = addr.isDefault;
  addr.status = 'deleted';
  addr.isDefault = false;
  await addr.save();

  if (wasDefault) {
    await Address.findOneAndUpdate(
      { userId, status: 'active' },
      { $set: { isDefault: true } },
      { sort: { createdAt: -1 } }
    );
  }
};
