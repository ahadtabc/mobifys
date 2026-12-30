// User Management Service: list, inspect, and block customer accounts

import User from '../../models/User.js';
import Address from '../../models/Address.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { USER_MESSAGES } from '../../constants/messages.js';
import { revokeAllUserTokens } from '../auth/tokenService.js';
import { escapeRegex, parsePagination } from '../../utils/queryHelpers.js';

// Legacy accounts may lack emailVerified; derive it from verification-era
// signals (status was only set to 'active' after OTP/Google verification).
const deriveEmailVerified = (user) =>
  user.emailVerified ?? (user.status === 'active' || Boolean(user.googleId));

const withDerivedEmailVerified = (user) => ({
  ...user,
  emailVerified: deriveEmailVerified(user),
});

const USER_SORT_OPTIONS = {
  latest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  name_asc: { name: 1, createdAt: -1 },
  name_desc: { name: -1, createdAt: -1 },
  wallet_desc: { walletBalance: -1, createdAt: -1 },
  wallet_asc: { walletBalance: 1, createdAt: -1 },
};

// --- List Users ---
export const listUsers = async ({
  page = 1,
  limit = 10,
  search = '',
  status = 'all',
  sort = 'latest',
  view = 'active',
}) => {
  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 100);
  const cleanSearch = search.trim();
  const cleanStatus = status.toLowerCase();
  const cleanSort = typeof sort === 'string' ? sort.toLowerCase() : 'latest';
  const isTrashView = String(view || 'active').toLowerCase() === 'trash';
  const sortOrder = isTrashView
    ? { deletedAt: -1, createdAt: -1 }
    : USER_SORT_OPTIONS[cleanSort] || USER_SORT_OPTIONS.latest;

  const query = {
    role: 'user',
    isDeleted: isTrashView ? true : { $ne: true },
  };

  if (cleanSearch) {
    const escapedSearch = escapeRegex(cleanSearch);
    query.$or = [
      { name: { $regex: escapedSearch, $options: 'i' } },
      { email: { $regex: escapedSearch, $options: 'i' } },
      { phone: { $regex: escapedSearch, $options: 'i' } },
    ];
  }

  if (cleanStatus === 'active') {
    query.isBlocked = false;
  } else if (cleanStatus === 'blocked') {
    query.isBlocked = true;
  }

  const usersQuery = User.find(query)
    .select('-passwordHash')
    .sort(sortOrder)
    .skip(skip)
    .limit(parsedLimit)
    .lean();

  if (cleanSort === 'name_asc' || cleanSort === 'name_desc') {
    usersQuery.collation({ locale: 'en', strength: 2 });
  }

  const [totalUsers, users, totalAllUsers, activeUsers, blockedUsers, trashUsers] =
    await Promise.all([
      User.countDocuments(query),
      usersQuery,
      User.countDocuments({ role: 'user', isDeleted: { $ne: true } }),
      User.countDocuments({ role: 'user', isDeleted: { $ne: true }, isBlocked: false }),
      User.countDocuments({ role: 'user', isDeleted: { $ne: true }, isBlocked: true }),
      User.countDocuments({ role: 'user', isDeleted: true }),
    ]);

  const totalPages = Math.ceil(totalUsers / parsedLimit) || 1;
  const nowMs = Date.now();

  return {
    users: users.map((u) => {
      const base = withDerivedEmailVerified(u);
      if (!isTrashView) return base;
      const deadlineMs = u.scheduledPermanentDeleteAt
        ? new Date(u.scheduledPermanentDeleteAt).getTime()
        : 0;
      const daysRemaining = deadlineMs
        ? Math.max(0, Math.ceil((deadlineMs - nowMs) / (24 * 60 * 60 * 1000)))
        : 0;
      return { ...base, daysRemaining };
    }),
    pagination: {
      currentPage: parsedPage,
      totalPages,
      totalUsers,
      limit: parsedLimit,
      showingFrom: totalUsers === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalUsers),
    },
    stats: {
      total: totalAllUsers,
      active: activeUsers,
      blocked: blockedUsers,
      trash: trashUsers,
    },
  };
};

// --- Get User Details ---
export const getUserDetails = async (userId) => {
  const [user, addresses] = await Promise.all([
    User.findOne({ _id: userId, role: 'user' }).select('-passwordHash').lean(),
    Address.find({ userId, status: 'active' })
      .sort({ isDefault: -1, createdAt: -1 })
      .lean(),
  ]);

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }

  return { user: withDerivedEmailVerified(user), addresses };
};

// --- Block / Unblock User ---
export const toggleUserBlockStatus = async (userId) => {
  const user = await User.findOne({ _id: userId, role: 'user' });
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }

  // Backfill legacy accounts, then preserve verification state across
  // block/unblock (unblocking must not mark unverified accounts verified).
  if (user.emailVerified === undefined || user.emailVerified === null) {
    user.emailVerified = deriveEmailVerified(user);
  }

  user.isBlocked = !user.isBlocked;
  user.requiresUnblockOtp = !user.isBlocked;
  user.status = user.isBlocked
    ? 'blocked'
    : user.emailVerified
      ? 'active'
      : 'unverified';
  await user.save();

  if (user.isBlocked) {
    await revokeAllUserTokens(user._id, 'user');
  }

  return {
    _id: user._id,
    name: user.name,
    isBlocked: user.isBlocked,
    status: user.status,
    emailVerified: user.emailVerified,
  };
};

// --- Toggle Verification (admin manual override) ---
export const toggleUserVerificationStatus = async (userId) => {
  const user = await User.findOne({ _id: userId, role: 'user' });
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, USER_MESSAGES.NOT_FOUND);
  }

  if (user.emailVerified === undefined || user.emailVerified === null) {
    user.emailVerified = deriveEmailVerified(user);
  }

  user.emailVerified = !user.emailVerified;
  user.status = user.isBlocked
    ? 'blocked'
    : user.emailVerified
      ? 'active'
      : 'unverified';
  await user.save();

  // Unverifying an account ends its sessions (login already requires a
  // verified email, so existing tokens must not survive the change).
  if (!user.emailVerified) {
    await revokeAllUserTokens(user._id, 'user');
  }

  return {
    _id: user._id,
    name: user.name,
    isBlocked: user.isBlocked,
    status: user.status,
    emailVerified: user.emailVerified,
  };
};

// --- Get Referral Overview ---
export const getAdminReferralOverview = async () => {
  const referrals = await User.find({
    role: 'user',
    referredBy: { $ne: null },
  })
    .select('name email status emailVerified createdAt referredBy')
    .populate('referredBy', 'name email referralCode')
    .sort({ createdAt: -1 })
    .lean();

  const verifiedReferrals = referrals.filter((u) => u.emailVerified || u.status === 'active').length;

  return {
    summary: {
      totalReferredUsers: referrals.length,
      verifiedReferrals,
      totalRewardsCredited: verifiedReferrals * 300,
    },
    referrals,
  };
};
