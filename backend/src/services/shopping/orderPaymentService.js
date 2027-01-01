// Order Payment Service: handle Razorpay verification, retries, method switching, and unpaid expiry

import Order from '../../models/Order.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { debitWallet } from '../account/walletService.js';
import { runInTransaction } from '../../utils/transaction.js';
import {
  assertStockAvailableForOrderItems,
  deductStockForOrderItems,
  restoreStockForOrderItems,
} from './orderStockService.js';
import {
  createRazorpayOrder,
  verifyRazorpaySignature,
} from './razorpayService.js';
import {
  findUserOrderOrThrow,
  incrementOrderCouponAndOfferUsage,
} from './orderHelpers.js';

const UNPAID_RAZORPAY_EXPIRY_MS = 12 * 60 * 60 * 1000;
const AUTO_CANCEL_UNPAID_REASON =
  'Automatically cancelled: payment not completed within 12 hours';

/**
 * Cancel Razorpay orders that stayed unpaid for more than 12 hours and restore their stock.
 */
export const cancelExpiredUnpaidRazorpayOrders = async (userId = null) => {
  const cutoff = new Date(Date.now() - UNPAID_RAZORPAY_EXPIRY_MS);
  const filter = {
    paymentMethod: 'RAZORPAY',
    paymentStatus: { $in: ['Pending', 'Failed'] },
    status: 'Pending',
    createdAt: { $lte: cutoff },
  };
  if (userId) filter.user = userId;

  const expiredOrders = await Order.find(filter);
  if (!expiredOrders.length) return 0;

  const now = new Date();
  let cancelledCount = 0;

  for (const order of expiredOrders) {
    const activeItems = (order.items || []).filter((item) => item.status !== 'Cancelled');
    if (order.stockDeducted !== false && activeItems.length > 0) {
      await restoreStockForOrderItems(activeItems);
    }

    order.items.forEach((item) => {
      if (item.status !== 'Cancelled') {
        item.status = 'Cancelled';
        item.cancellationReason = AUTO_CANCEL_UNPAID_REASON;
        item.cancelledAt = now;
      }
    });

    order.status = 'Cancelled';
    order.cancellationReason = AUTO_CANCEL_UNPAID_REASON;
    order.cancelledAt = now;
    await order.save();
    cancelledCount += 1;
  }

  return cancelledCount;
};

/**
 * Verify a completed Razorpay payment signature and mark the order as Paid & Placed.
 */
export const verifyRazorpayOrderPayment = async ({
  userId,
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) => {
  const order = await findUserOrderOrThrow(userId, orderId);

  // Prevent duplicate payment verification.
  if (order.paymentStatus === 'Paid') return order;

  if (order.status === 'Cancelled') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cancelled order cannot be paid or verified'
    );
  }

  const expectedRazorpayOrderId = order.razorpayOrderId;
  const receivedRazorpayOrderId = razorpayOrderId || expectedRazorpayOrderId;

  if (!expectedRazorpayOrderId || receivedRazorpayOrderId !== expectedRazorpayOrderId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Razorpay order ID does not match this order'
    );
  }

  const isValid = verifyRazorpaySignature({
    razorpayOrderId: receivedRazorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });

  if (!isValid) {
    order.paymentStatus = 'Failed';
    await order.save();
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Payment signature verification failed');
  }

  await runInTransaction(async (session) => {
    const options = session ? { session } : undefined;
    if (order.stockDeducted === false) {
      await deductStockForOrderItems(order.items, session);
      await incrementOrderCouponAndOfferUsage(order, options);
      order.stockDeducted = true;
    }

    order.paymentStatus = 'Paid';
    order.status = 'Placed';
    order.razorpayOrderId = receivedRazorpayOrderId;
    order.razorpayPaymentId = razorpayPaymentId;
    await order.save(options);
  });

  return order;
};

/**
 * Record a failed Razorpay attempt on an unpaid order.
 */
export const markRazorpayPaymentFailed = async ({ userId, orderId }) => {
  const order = await findUserOrderOrThrow(userId, orderId);

  if (
    order.paymentStatus !== 'Paid' &&
    order.paymentStatus !== 'Refunded' &&
    order.status !== 'Cancelled'
  ) {
    order.paymentStatus = 'Failed';
    await order.save();
  }

  return order;
};

/**
 * Generate a fresh Razorpay order for retrying payment on an existing unpaid order.
 */
export const retryRazorpayOrderPayment = async ({ userId, orderId }) => {
  await cancelExpiredUnpaidRazorpayOrders(userId);
  const order = await findUserOrderOrThrow(userId, orderId);

  if (order.paymentMethod !== 'RAZORPAY') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'This order is not a Razorpay order');
  }
  if (order.paymentStatus === 'Paid') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Order is already paid');
  }
  if (order.status === 'Cancelled') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cancelled order cannot be paid');
  }
  if (order.status === 'Returned' && order.paymentStatus === 'Refunded') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Returned and refunded order cannot be paid');
  }
  if (order.stockDeducted === false) {
    await assertStockAvailableForOrderItems(order.items);
  }

  const razorpayOrder = await createRazorpayOrder({
    amountInInr: order.finalTotal,
    receipt: `${order.orderNumber}-R`,
  });

  order.razorpayOrderId = razorpayOrder.id;
  order.paymentStatus = 'Pending';
  await order.save();

  return { order, razorpayOrder };
};

/**
 * Switch a failed/unpaid order to COD, RAZORPAY, or WALLET and complete/confirm it.
 */
export const retryOrderWithPaymentMethod = async ({
  userId,
  orderId,
  paymentMethod,
}) => {
  await cancelExpiredUnpaidRazorpayOrders(userId);
  const normalizedMethod = String(paymentMethod || '').toUpperCase();

  if (!['COD', 'RAZORPAY', 'WALLET'].includes(normalizedMethod)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Invalid payment method. Choose COD, RAZORPAY, or WALLET.'
    );
  }

  const order = await findUserOrderOrThrow(userId, orderId);

  if (normalizedMethod === 'RAZORPAY') {
    if (order.paymentMethod !== 'RAZORPAY') {
      order.paymentMethod = 'RAZORPAY';
      await order.save();
    }
    return retryRazorpayOrderPayment({ userId, orderId });
  }

  if (order.paymentStatus === 'Paid') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Order is already paid');
  }
  if (order.status === 'Cancelled') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cancelled order cannot be paid');
  }
  if (order.status === 'Returned' && order.paymentStatus === 'Refunded') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Returned and refunded order cannot be paid');
  }
  if (order.stockDeducted === false) {
    await assertStockAvailableForOrderItems(order.items);
  }

  if (normalizedMethod === 'COD') {
    const updatedOrder = await runInTransaction(async (session) => {
      const options = session ? { session } : undefined;
      if (order.stockDeducted === false) {
        await deductStockForOrderItems(order.items, session);
        await incrementOrderCouponAndOfferUsage(order, options);
        order.stockDeducted = true;
      }
      order.paymentMethod = 'COD';
      order.paymentStatus = 'Pending';
      order.status = 'Pending';
      order.razorpayOrderId = '';
      await order.save(options);
      return order;
    });

    return {
      order: updatedOrder,
      message: 'Order confirmed with Cash on Delivery',
    };
  }

  // WALLET payment
  const updatedOrder = await runInTransaction(async (session) => {
    const options = session ? { session } : undefined;
    if (order.stockDeducted === false) {
      await deductStockForOrderItems(order.items, session);
      order.stockDeducted = true;
    }

    await debitWallet({
      userId,
      amount: order.finalTotal,
      source: 'ORDER_PAYMENT',
      description: `Payment for order ${order.orderNumber}`,
      orderId: order._id,
      session,
    });

    order.paymentMethod = 'WALLET';
    order.paymentStatus = 'Paid';
    order.status = 'Placed';
    order.walletAmountUsed = order.finalTotal;
    order.razorpayOrderId = '';
    await order.save(options);
    return order;
  });

  return {
    order: updatedOrder,
    message: 'Order paid successfully via Mobifys Wallet',
  };
};
