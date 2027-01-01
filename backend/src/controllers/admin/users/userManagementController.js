// Admin User Controller: view and moderate customer accounts

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { USER_MESSAGES } from '../../../constants/messages.js';
import { validateObjectId } from '../../../validators/authValidator.js';
import {
  getAdminReferralOverview,
  getUserDetails,
  listUsers,
  toggleUserBlockStatus,
  toggleUserVerificationStatus,
} from '../../../services/account/userManagementService.js';

// --- Get Users ---
export const getAllUsers = asyncHandler(async (req, res) => {
  const { users, pagination, stats } = await listUsers({
    page: req.query.page,
    limit: req.query.limit,
    search: req.query.search,
    status: req.query.status,
    sort: req.query.sort,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    users,
    pagination,
    stats,
  });
});

export const getReferralsOverview = asyncHandler(async (req, res) => {
  const data = await getAdminReferralOverview();
  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...data,
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'User');
  const { user, addresses } = await getUserDetails(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    user,
    addresses,
  });
});

// --- Moderation ---
export const toggleBlockUser = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'User');
  const user = await toggleUserBlockStatus(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.blockToggled(user.name, user.isBlocked),
    user,
  });
});

export const toggleVerificationUser = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'User');
  const user = await toggleUserVerificationStatus(req.params.id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: USER_MESSAGES.verificationToggled(user.name, user.emailVerified),
    user,
  });
});


