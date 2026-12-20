// Account Address Service: manage user addresses and PIN lookups

import { createRequire } from 'node:module';
import Address from '../../models/Address.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ADDRESS_MESSAGES } from '../../constants/messages.js';
import { INDIAN_STATES } from '../../validators/addressValidator.js';

// --- Constants & Helpers ---
const require = createRequire(import.meta.url);
const { getIndiaPincode } = require('india-pincode');
const pincodeDataset = getIndiaPincode();

const STATE_ALIASES = {
  'andaman & nicobar islands': 'Andaman and Nicobar Islands',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
  'dadra & nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra & nagar haveli and daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'the dadra and nagar haveli and daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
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

const titleCase = (value = '') =>
  String(value)
    .toLowerCase()
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());

// --- PIN Code Lookup ---
export const lookupIndianPincode = async (pin) => {
  const result = pincodeDataset.getByPincode(pin);
  if (!result.success) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ADDRESS_MESSAGES.PIN_RECORDS_NOT_FOUND);
  }

  const offices = result.data.data;
  const primary = offices.find((office) => office.delivery) || offices[0];
  const city = normalizePostalCity(titleCase(primary.district || primary.area || ''));
  const state = normalizePostalState(primary.state || primary.circle || '');

  return {
    pin,
    city,
    district: titleCase(primary.district || ''),
    state,
    area: primary.area || '',
    postOffices: offices.slice(0, 8).map((office) => ({
      name: office.area || '',
      district: titleCase(office.district || ''),
      state: normalizePostalState(office.state || office.circle || ''),
    })),
  };
};

// --- Get Addresses ---
export const listUserAddresses = async (userId) => {
  const addresses = await Address.find({ userId, status: 'active' })
    .sort({ isDefault: -1, createdAt: -1 })
    .lean();

  const missingName = addresses.some((a) => !String(a.recipientName || '').trim());
  if (!missingName) return addresses;

  const user = await User.findById(userId).select('name').lean();
  const fallbackName = String(user?.name || '').trim();
  if (!fallbackName) return addresses;

  const idsToBackfill = addresses
    .filter((a) => !String(a.recipientName || '').trim())
    .map((a) => a._id);

  if (idsToBackfill.length > 0) {
    await Address.updateMany(
      { _id: { $in: idsToBackfill } },
      { $set: { recipientName: fallbackName } }
    );
  }

  return addresses.map((a) => ({
    ...a,
    recipientName: String(a.recipientName || '').trim() || fallbackName,
  }));
};

// --- Create Address ---
export const createUserAddress = async ({
  userId,
  label,
  recipientName,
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
    recipientName: recipientName || '',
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
  const { label, recipientName, address, street, city, state, pin, phone, isDefault } = payload;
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
  if (recipientName !== undefined) addr.recipientName = recipientName;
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
