// Wallet Service: get balance & transactions, credit refunds, and debit order payments

import User from '../../models/User.js';
import Wallet from '../../models/Wallet.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';

// Ensure Wallet document exists and stays synced with User.walletBalance
export const getOrCreateWallet = async (userId, session = null) => {
  const options = session ? { session } : {};
  let wallet = await Wallet.findOne({ user: userId }, null, options);

  if (!wallet) {
    const user = await User.findById(userId).select('walletBalance').lean();
    const initialBalance = Number(user?.walletBalance || 0);
    const created = await Wallet.create(
      [{ user: userId, balance: initialBalance, transactions: [] }],
      options
    );
    wallet = created[0];
  }

  return wallet;
};

// Get Wallet summary & sorted transaction history (latest first)
export const getUserWallet = async (userId) => {
  const wallet = await getOrCreateWallet(userId);
  const transactions = [...(wallet.transactions || [])].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  return {
    balance: Number(wallet.balance || 0),
    transactions,
  };
};

// Credit amount to wallet (e.g., Cancel Refund, Return Refund, Referral Bonus)
export const creditWallet = async ({
  userId,
  amount,
  source,
  description,
  orderId = null,
  session = null,
}) => {
  const numericAmount = Math.round(Number(amount || 0));
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return null;

  const options = session ? { session } : {};
  const wallet = await getOrCreateWallet(userId, session);

  wallet.balance = Number(wallet.balance || 0) + numericAmount;
  wallet.transactions.push({
    type: 'CREDIT',
    amount: numericAmount,
    source,
    description,
    orderId,
  });

  await wallet.save(options);
  await User.updateOne(
    { _id: userId },
    { $set: { walletBalance: wallet.balance } },
    options
  );

  return wallet;
};

// Debit amount from wallet (e.g., Pay for Order using Wallet)
export const debitWallet = async ({
  userId,
  amount,
  source = 'ORDER_PAYMENT',
  description,
  orderId = null,
  session = null,
}) => {
  const numericAmount = Math.round(Number(amount || 0));
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid wallet debit amount');
  }

  const options = session ? { session } : {};
  const wallet = await getOrCreateWallet(userId, session);

  if (Number(wallet.balance || 0) < numericAmount) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Insufficient wallet balance. Available: ₹${wallet.balance}`
    );
  }

  wallet.balance = Number(wallet.balance || 0) - numericAmount;
  wallet.transactions.push({
    type: 'DEBIT',
    amount: numericAmount,
    source,
    description,
    orderId,
  });

  await wallet.save(options);
  await User.updateOne(
    { _id: userId },
    { $set: { walletBalance: wallet.balance } },
    options
  );

  return wallet;
};