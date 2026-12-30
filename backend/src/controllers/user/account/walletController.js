// Wallet Controller: return current user's wallet balance, transactions, and Razorpay recharge

import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import {
  createWalletRechargeOrder,
  getUserWallet,
  verifyWalletRechargePayment,
} from '../../../services/account/walletService.js';

export const getMyWallet = asyncHandler(async (req, res) => {
  const wallet = await getUserWallet(req.user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...wallet,
  });
});

export const createRechargeOrder = asyncHandler(async (req, res) => {
  const result = await createWalletRechargeOrder({
    userId: req.user._id,
    amount: req.body.amount,
  });

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    ...result,
  });
});

export const verifyRechargePayment = asyncHandler(async (req, res) => {
  const wallet = await verifyWalletRechargePayment({
    userId: req.user._id,
    razorpayOrderId: req.body.razorpay_order_id,
    razorpayPaymentId: req.body.razorpay_payment_id,
    razorpaySignature: req.body.razorpay_signature,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Wallet recharged successfully',
    ...wallet,
  });
});