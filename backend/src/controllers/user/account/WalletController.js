// Wallet Controller: return current user's wallet balance and transactions

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { getUserWallet } from '../../../services/account/walletService.js';

export const getMyWallet = asyncHandler(async (req, res) => {
  const wallet = await getUserWallet(req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...wallet,
  });
});