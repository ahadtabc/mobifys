// Referral Reward Service: credit ₹100 to invited user and ₹200 to referrer
// only after the invited user's first order is delivered and completes the 7-day return period without returns.

import User from '../../models/User.js';
import Order from '../../models/Order.js';
import { creditWallet } from './walletService.js';

export const REFERRAL_NEW_USER_REWARD = 100;
export const REFERRAL_REFERRER_REWARD = 200;
const RETURN_WINDOW_DAYS = 7;
const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

const RETURNED_ITEM_STATUSES = new Set([
  'Return Requested',
  'Return Approved',
  'Returned',
]);

const hasOrderReturn = (order) => {
  if (!order) return false;
  if (order.status === 'Returned') return true;
  if (['Requested', 'Approved', 'Completed'].includes(order.returnStatus)) {
    return true;
  }
  return (order.items || []).some((item) =>
    RETURNED_ITEM_STATUSES.has(item.status)
  );
};

export const processMatureReferralRewards = async () => {
  const candidates = await User.find({
    role: 'user',
    status: 'active',
    referredBy: { $ne: null },
    referralWelcomeGiftUsed: { $ne: true },
    referralRewardStatus: { $nin: ['credited', 'forfeited'] },
  })
    .select('_id name referredBy')
    .lean();

  if (!candidates.length) return { creditedCount: 0, forfeitedCount: 0 };

  const now = Date.now();
  let creditedCount = 0;
  let forfeitedCount = 0;

  for (const candidate of candidates) {
    const firstOrder = await Order.findOne({
      user: candidate._id,
      status: { $nin: ['Pending', 'Cancelled'] },
    })
      .sort({ createdAt: 1 })
      .select('_id status deliveredAt returnStatus items.status')
      .lean();

    if (!firstOrder) continue;

    if (hasOrderReturn(firstOrder)) {
      const forfeited = await User.findOneAndUpdate(
        {
          _id: candidate._id,
          referralWelcomeGiftUsed: { $ne: true },
          referralRewardStatus: { $nin: ['credited', 'forfeited'] },
        },
        {
          $set: {
            referralRewardStatus: 'forfeited',
            referralWelcomeGiftUsed: true,
          },
        }
      );
      if (forfeited) forfeitedCount += 1;
      continue;
    }

    if (firstOrder.status !== 'Delivered' || !firstOrder.deliveredAt) {
      continue;
    }

    const deliveredAtMs = new Date(firstOrder.deliveredAt).getTime();
    if (Number.isNaN(deliveredAtMs) || now < deliveredAtMs + RETURN_WINDOW_MS) {
      continue;
    }

    // Atomically claim the reward before crediting wallets so concurrent checks cannot double-credit.
    const claimed = await User.findOneAndUpdate(
      {
        _id: candidate._id,
        referralWelcomeGiftUsed: { $ne: true },
        referralRewardStatus: { $nin: ['credited', 'forfeited'] },
      },
      {
        $set: {
          referralRewardStatus: 'credited',
          referralWelcomeGiftUsed: true,
        },
      }
    );

    if (!claimed) continue;

    await Promise.all([
      creditWallet({
        userId: candidate._id,
        amount: REFERRAL_NEW_USER_REWARD,
        source: 'REFERRAL_BONUS',
        description: 'Referral welcome reward after completing first order return period',
        orderId: firstOrder._id,
      }),
      creditWallet({
        userId: candidate.referredBy,
        amount: REFERRAL_REFERRER_REWARD,
        source: 'REFERRAL_BONUS',
        description: `Referral reward for inviting ${candidate.name}`,
        orderId: firstOrder._id,
      }),
    ]);

    creditedCount += 1;
  }

  return { creditedCount, forfeitedCount };
};
