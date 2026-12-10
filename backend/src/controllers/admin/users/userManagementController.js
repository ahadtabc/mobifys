// Admin User Controller: view and moderate customer accounts

import asyncHandler from '../../../utils/asyncHandler.js';
import { validateObjectId } from '../../../validators/authValidator.js';
import {
  getUserDetails,
  listUsers,
  toggleUserBlockStatus,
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

  res.status(200).json({
    success: true,
    users,
    pagination,
    stats,
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'User');
  const { user, addresses } = await getUserDetails(req.params.id);

  res.status(200).json({
    success: true,
    user,
    addresses,
  });
});

// --- Moderation ---
export const toggleBlockUser = asyncHandler(async (req, res) => {
  validateObjectId(req.params.id, 'User');
  const user = await toggleUserBlockStatus(req.params.id);

  res.status(200).json({
    success: true,
    message: user.isBlocked
      ? `${user.name} has been blocked`
      : `${user.name} has been unblocked`,
    user,
  });
});
