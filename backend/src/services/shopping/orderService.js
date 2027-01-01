
// Order Service: validate checkout inventory, create orders, and deduct stock after placement

import crypto from 'crypto';
import Address from '../../models/Address.js';
import Cart from '../../models/Cart.js';
import Coupon from '../../models/Coupon.js';
import Offer from '../../models/Offer.js';
import Order from '../../models/Order.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { creditWallet, debitWallet } from '../account/walletService.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { getUserCart, validateCartForCheckout } from './cartService.js';
import {
  buildPaginationMeta,
  buildSearchRegex,
  parsePagination,
} from '../../utils/queryHelpers.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';
import {
  deductStockForCartItems,
  deductStockForOrderItems,
  restoreStockForOrderItems,
} from './orderStockService.js';

export {
  deductStockForCartItems,
  restoreStockForOrderItems,
} from './orderStockService.js';

import { runInTransaction } from '../../utils/transaction.js';
import {
  createRazorpayOrder,
  RAZORPAY_MAX_AMOUNT_INR,
  verifyRazorpaySignature,
} from './razorpayService.js';

const CANCELLABLE_STATUSES = new Set([
  'Pending',
  'Placed',
  'Confirmed',
  'Packed',
  'Shipped',
]);

const UNPAID_RAZORPAY_EXPIRY_MS = 12 * 60 * 60 * 1000;
const AUTO_CANCEL_UNPAID_REASON =
  'Automatically cancelled: payment not completed within 12 hours';

export const cancelExpiredUnpaidRazorpayOrders = async (userId = null) => {
  const cutoff = new Date(Date.now() - UNPAID_RAZORPAY_EXPIRY_MS);
  const filter = {
    paymentMethod: 'RAZORPAY',
    paymentStatus: { $in: ['Pending', 'Failed'] },
    status: 'Pending',
    createdAt: { $lte: cutoff },
  };
  if (userId) {
    filter.user = userId;
  }

  const expiredOrders = await Order.find(filter);
  if (!expiredOrders.length) return 0;

  const now = new Date();
  let cancelledCount = 0;

  for (const order of expiredOrders) {
    const activeItems = (order.items || []).filter(
      (item) => item.status !== 'Cancelled'
    );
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

// --- Order & Stock Block Helpers ---

const generateOrderNumber = () => {
  const stamp = Date.now().toString(36).toUpperCase();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MOB-${stamp}-${suffix}`;
};

const buildOrderItemsFromCart = (cartItems = []) =>
  cartItems.map((item) => ({
    product: item.product._id,
    variantId: item.variantId || null,
    name: item.product.name,
    sku: item.product.sku || '',
    image: item.image || item.product.images?.[0] || '',
    selectedColor: item.selectedColor || '',
    selectedTier: item.selectedTier || '',
    quantity: item.quantity,
    regularPrice: item.product.regularPrice,
    salePrice: item.product.salePrice,
    lineTotal: item.lineSale,
    status: 'Active',
  }));

const buildShippingSnapshot = (address, user) => ({
  label: address.label || 'Home',
  recipientName: address.recipientName || user?.name || '',
  phone: address.phone,
  address: address.address,
  street: address.street || '',
  city: address.city,
  state: address.state || '',
  pin: address.pin,
});

const buildUserOrderFilter = ({ userId, status = '', search = '' }) => {
  const andConditions = [{ user: userId }];

  const cleanStatus = String(status || '').trim();

  if (cleanStatus && cleanStatus !== 'All') {
    if (cleanStatus === 'Returned') {
      andConditions.push({
        $or: [
          { status: 'Returned' },
          {
            returnStatus: {
              $in: ['Requested', 'Approved', 'Rejected', 'Completed'],
            },
          },
          {
            'items.status': {
              $in: [
                'Return Requested',
                'Return Approved',
                'Return Rejected',
                'Returned',
              ],
            },
          },
        ],
      });
    } else {
      andConditions.push({ status: cleanStatus });
    }
  }

  const searchRegex = buildSearchRegex(search);

  if (searchRegex) {
    andConditions.push({
      $or: [
        { orderNumber: searchRegex },
        { 'items.name': searchRegex },
        { 'shippingAddress.city': searchRegex },
      ],
    });
  }

  return andConditions.length === 1
    ? andConditions[0]
    : { $and: andConditions };
};

export const recalculateOrderTotalsAfterItemCancel = (
  order,
  remainingActive = []
) => {
  const prevSubtotalMrp = Number(order.subtotalMrp) || 0;
  const prevSubtotalSale = Number(order.subtotalSale) || 0;
  const prevOfferDiscount = Math.max(0, prevSubtotalMrp - prevSubtotalSale);
  const prevReferralDiscount = Math.max(
    0,
    (Number(order.totalDiscount) || 0) - prevOfferDiscount
  );

  const subtotalMrp = remainingActive.reduce(
    (sum, item) =>
      sum + (Number(item.regularPrice) || 0) * item.quantity,
    0
  );

  const subtotalSale = remainingActive.reduce(
    (sum, item) => sum + (Number(item.lineTotal) || 0),
    0
  );

  const ratio = prevSubtotalSale > 0 ? subtotalSale / prevSubtotalSale : 0;
  const totalDiscount = Math.max(0, subtotalMrp - subtotalSale);
  const couponDiscount = Math.min(
    subtotalSale,
    Math.round((Number(order.couponDiscount) || 0) * ratio)
  );
  const referralDiscount = Math.min(
    Math.max(0, subtotalSale - couponDiscount),
    Math.round(prevReferralDiscount * ratio)
  );

  order.subtotalMrp = subtotalMrp;
  order.subtotalSale = subtotalSale;
  order.totalDiscount = totalDiscount + referralDiscount;
  order.couponDiscount = couponDiscount;

  order.finalTotal = Math.max(
    0,
    subtotalSale -
      couponDiscount -
      referralDiscount +
      (order.taxAmount || 0) +
      (order.shippingFee || 0)
  );
};

// ======================================================
// PLACE USER ORDER
// ======================================================

export const placeUserOrder = async ({
  userId,
  addressId,
  couponCode = '',
  paymentMethod = 'COD',
  selectedItemIds = null,
}) => {
  validateObjectId(addressId, 'Address');

  const [user, address] = await Promise.all([
    User.findById(userId).select('name').lean(),
    Address.findOne({
      _id: addressId,
      userId,
      status: 'active',
    }).lean(),
  ]);

  if (!address) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.ADDRESS_NOT_FOUND
    );
  }

  const normalizedMethod = String(paymentMethod || 'COD').toUpperCase();

  if (!['COD', 'RAZORPAY', 'WALLET'].includes(normalizedMethod)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.UNSUPPORTED_PAYMENT);
  }

  const verified = await validateCartForCheckout({
    userId,
    couponCode,
    selectedItemIds,
  });

  const {
    cart,
    coupon,
    couponDiscount = 0,
    referralDiscount = 0,
    taxAmount = 0,
    shippingFee = 0,
    finalTotal,
  } = verified;

  const orderItems = buildOrderItemsFromCart(cart.items);
  const orderNumber = generateOrderNumber();

  const orderDoc = {
    orderNumber,
    orderId: orderNumber,
    user: userId,
    items: orderItems,
    shippingAddress: buildShippingSnapshot(address, user),

    coupon: coupon
      ? {
          code: coupon.code,
          title: coupon.title || '',
          discountAmount: couponDiscount,
        }
      : {
          code: '',
          title: '',
          discountAmount: 0,
        },

    subtotalMrp: cart.subtotalMrp,
    subtotalSale: cart.subtotalSale,
    totalDiscount: cart.totalDiscount + referralDiscount,
    couponDiscount,
    taxAmount,
    shippingFee,
    finalTotal,

    paymentMethod: normalizedMethod,
    paymentStatus: normalizedMethod === 'WALLET' ? 'Paid' : 'Pending',
    status: normalizedMethod === 'WALLET' ? 'Placed' : 'Pending',
    walletAmountUsed: normalizedMethod === 'WALLET' ? finalTotal : 0,
    stockDeducted: normalizedMethod !== 'RAZORPAY',
    razorpayOrderId: '',
  };

  if (normalizedMethod === 'RAZORPAY' && finalTotal > RAZORPAY_MAX_AMOUNT_INR) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Online payment via Razorpay is limited to ₹${RAZORPAY_MAX_AMOUNT_INR.toLocaleString('en-IN')} per order. Please use Cash on Delivery (COD) or Wallet.`
    );
  }

  // Order + stock deduction + coupon usage + cart clear
  // commit atomically where MongoDB transactions are supported.

  const appliedOfferIds = [
    ...new Set(
      (cart.items || [])
        .map((item) => item.appliedOffer?._id)
        .filter(Boolean)
        .map(String)
    ),
  ];

  const order = await runInTransaction(async (session) => {
    const options = session ? { session } : undefined;

    let createdOrder = null;
    let couponCounted = false;
    let offerCounted = false;

    try {
      [createdOrder] = await Order.create([orderDoc], options);
      if (normalizedMethod === 'WALLET') {
  await debitWallet({
    userId,
    amount: finalTotal,
    source: 'ORDER_PAYMENT',
    description: `Payment for order ${orderNumber}`,
    orderId: createdOrder._id,
    session,
  });
}
      const couponIdsToIncrement =
        Array.isArray(coupon?._ids) && coupon._ids.length > 0
          ? coupon._ids
          : coupon?._id
            ? [coupon._id]
            : [];
      if (couponIdsToIncrement.length > 0) {
        await Coupon.updateMany(
          { _id: { $in: couponIdsToIncrement } },
          { $inc: { usageCount: 1 } },
          options
        );
        await Coupon.updateMany(
          {
            _id: { $in: couponIdsToIncrement },
            usageLimit: { $gt: 0 },
            $expr: { $gte: ['$usageCount', '$usageLimit'] },
          },
          { $set: { isActive: false } },
          options
        );

        couponCounted = true;
      }

      if (appliedOfferIds.length > 0) {
        await Offer.updateMany(
          { _id: { $in: appliedOfferIds } },
          { $inc: { usageCount: 1 } },
          options
        );
        await Offer.updateMany(
          {
            _id: { $in: appliedOfferIds },
            usageLimit: { $gt: 0 },
            $expr: { $gte: ['$usageCount', '$usageLimit'] },
          },
          { $set: { isActive: false } },
          options
        );

        offerCounted = true;
      }

      if (normalizedMethod !== 'RAZORPAY') {
        await deductStockForCartItems(cart.items, session);
      }

      const orderedItemIds = (cart.items || [])
        .map((item) => item._id)
        .filter(Boolean);

      if (orderedItemIds.length > 0) {
        await Cart.updateOne(
          { userId },
          {
            $pull: {
              items: {
                _id: { $in: orderedItemIds },
              },
            },
          },
          options
        );
      } else {
        await Cart.updateOne(
          { userId },
          { $set: { items: [] } },
          options
        );
      }
      return createdOrder;
    } catch (err) {
      if (!session) {
        if (createdOrder) {
          await Order.deleteOne({
            _id: createdOrder._id,
          }).catch(() => {});
        }

        const couponIdsToRollback =
          Array.isArray(coupon?._ids) && coupon._ids.length > 0
            ? coupon._ids
            : coupon?._id
              ? [coupon._id]
              : [];
        if (couponCounted && couponIdsToRollback.length > 0) {
          await Coupon.updateMany(
            { _id: { $in: couponIdsToRollback } },
            { $inc: { usageCount: -1 } }
          ).catch(() => {});
        }

        if (offerCounted && appliedOfferIds.length > 0) {
          await Offer.updateMany(
            { _id: { $in: appliedOfferIds } },
            { $inc: { usageCount: -1 } }
          ).catch(() => {});
        }
      }

      throw err;
    }
  });

  invalidateStorefrontCatalogCache({
    scope: 'order',
    productIds: cart.items.map((item) =>
      String(item.product._id)
    ),
  });

  const emptyCart = await getUserCart(userId);

  let razorpayOrder = null;

  if (normalizedMethod === 'RAZORPAY') {
    razorpayOrder = await createRazorpayOrder({
      amountInInr: order.finalTotal,
      receipt: order.orderNumber,
    });

    order.razorpayOrderId = razorpayOrder.id;
    await order.save();
  }

  return {
    order,
    cart: emptyCart,
    razorpayOrder,
  };
};

// ======================================================
// VERIFY RAZORPAY PAYMENT
// ======================================================

export const verifyRazorpayOrderPayment = async ({
  userId,
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) => {
  validateObjectId(orderId, 'Order');

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  // Prevent duplicate payment verification.
  if (order.paymentStatus === 'Paid') {
    return order;
  }

  // Verify Razorpay order ID belongs to this Mobifys order.
  const expectedRazorpayOrderId = order.razorpayOrderId;

  const receivedRazorpayOrderId =
    razorpayOrderId || expectedRazorpayOrderId;

  if (
    !expectedRazorpayOrderId ||
    receivedRazorpayOrderId !== expectedRazorpayOrderId
  ) {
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

    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Payment signature verification failed'
    );
  }

  await runInTransaction(async (session) => {
    const options = session ? { session } : undefined;
    if (order.stockDeducted === false) {
      await deductStockForOrderItems(order.items, session);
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

// ======================================================
// MARK RAZORPAY PAYMENT AS FAILED
// ======================================================

export const markRazorpayPaymentFailed = async ({
  userId,
  orderId,
}) => {
  validateObjectId(orderId, 'Order');

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  if (order.paymentStatus !== 'Paid') {
    order.paymentStatus = 'Failed';
    await order.save();
  }

  return order;
};

// ======================================================
// RETRY RAZORPAY PAYMENT
// ======================================================

export const retryRazorpayOrderPayment = async ({
  userId,
  orderId,
}) => {
  validateObjectId(orderId, 'Order');
  await cancelExpiredUnpaidRazorpayOrders(userId);

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  if (order.paymentMethod !== 'RAZORPAY') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'This order is not a Razorpay order'
    );
  }

  if (order.paymentStatus === 'Paid') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Order is already paid'
    );
  }

  if (order.status === 'Cancelled') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cancelled order cannot be paid'
    );
  }

  const razorpayOrder = await createRazorpayOrder({
    amountInInr: order.finalTotal,
    receipt: `${order.orderNumber}-R`,
  });

  order.razorpayOrderId = razorpayOrder.id;
  order.paymentStatus = 'Pending';

  await order.save();

  return {
    order,
    razorpayOrder,
  };
};

// ======================================================
// SWITCH / RETRY PAYMENT METHOD ON FAILED ORDER
// ======================================================

export const retryOrderWithPaymentMethod = async ({
  userId,
  orderId,
  paymentMethod,
}) => {
  validateObjectId(orderId, 'Order');
  await cancelExpiredUnpaidRazorpayOrders(userId);
  const normalizedMethod = String(paymentMethod || '').toUpperCase();

  if (!['COD', 'RAZORPAY', 'WALLET'].includes(normalizedMethod)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Invalid payment method. Choose COD, RAZORPAY, or WALLET.'
    );
  }

  if (normalizedMethod === 'RAZORPAY') {
    const order = await Order.findOne({ _id: orderId, user: userId });
    if (!order) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
    }
    if (order.paymentMethod !== 'RAZORPAY') {
      order.paymentMethod = 'RAZORPAY';
      await order.save();
    }
    return retryRazorpayOrderPayment({ userId, orderId });
  }

  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  if (order.paymentStatus === 'Paid') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Order is already paid');
  }
  if (order.status === 'Cancelled') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cancelled order cannot be paid');
  }

  if (normalizedMethod === 'COD') {
    const updatedOrder = await runInTransaction(async (session) => {
      const options = session ? { session } : undefined;
      if (order.stockDeducted === false) {
        await deductStockForOrderItems(order.items, session);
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

// ======================================================
// LIST USER ORDERS
// ======================================================

const USER_ORDER_SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  amount_desc: { finalTotal: -1, createdAt: -1 },
  amount_asc: { finalTotal: 1, createdAt: -1 },
};

export const listUserOrders = async ({
  userId,
  search = '',
  status = '',
  sort = 'newest',
  page = 1,
  limit = 10,
}) => {
  await cancelExpiredUnpaidRazorpayOrders(userId);
  const filter = buildUserOrderFilter({
    userId,
    status,
    search,
  });

  const {
    page: currentPage,
    limit: perPage,
    skip,
  } = parsePagination(page, limit, 50);

  const sortQuery = USER_ORDER_SORT_MAP[sort] || USER_ORDER_SORT_MAP.newest;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort(sortQuery)
      .skip(skip)
      .limit(perPage)
      .lean(),

    Order.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: buildPaginationMeta(
      total,
      currentPage,
      perPage
    ),
  };
};

// ======================================================
// GET ORDER DETAIL
// ======================================================

export const getUserOrderById = async ({
  userId,
  orderId,
}) => {
  validateObjectId(orderId, 'Order');
  await cancelExpiredUnpaidRazorpayOrders(userId);

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  }).lean();

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  return order;
};

// ======================================================
// CANCEL ENTIRE ORDER
// ======================================================

export const cancelUserOrder = async ({
  userId,
  orderId,
  reason = '',
}) => {
  validateObjectId(orderId, 'Order');

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  if (!CANCELLABLE_STATUSES.has(order.status)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.CANNOT_CANCEL
    );
  }

  const activeItems = order.items.filter(
    (item) => item.status !== 'Cancelled'
  );

  const hasNonCancellableActiveItem = activeItems.some(
    (item) =>
      item.fulfillmentStatus &&
      !CANCELLABLE_STATUSES.has(item.fulfillmentStatus)
  );

  if (hasNonCancellableActiveItem) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.CANNOT_CANCEL
    );
  }

  const cleanReason = String(reason || '').trim();
  const now = new Date();

  if (order.stockDeducted !== false) {
    await restoreStockForOrderItems(activeItems);
  }

  order.items.forEach((item) => {
    if (item.status !== 'Cancelled') {
      item.status = 'Cancelled';
      item.cancellationReason = cleanReason;
      item.cancelledAt = now;
    }
  });

  order.status = 'Cancelled';
  order.cancellationReason = cleanReason;
  order.cancelledAt = now;

    // Direct refund to wallet if the order was already Paid (Razorpay or Wallet)
  if (order.paymentStatus === 'Paid') {
    const refundNow = Math.max(
      0,
      Number(order.finalTotal || 0) - Number(order.refundAmount || 0)
    );
    if (refundNow > 0) {
      await creditWallet({
        userId: order.user,
        amount: refundNow,
        source: 'ORDER_CANCEL',
        description: `Refund for cancelled order ${order.orderNumber}`,
        orderId: order._id,
      });
      order.refundAmount = Number(order.refundAmount || 0) + refundNow;
      order.refundCredited = true;
      order.paymentStatus = 'Refunded';
    }
  }

  await order.save();

  return order.toObject();
};

// ======================================================
// CANCEL SINGLE ORDER ITEM
// ======================================================

export const cancelUserOrderItem = async ({
  userId,
  orderId,
  itemId,
  reason = '',
}) => {
  validateObjectId(orderId, 'Order');

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  if (!CANCELLABLE_STATUSES.has(order.status)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.CANNOT_CANCEL
    );
  }

  const targetItem = order.items.find(
    (item) =>
      String(item._id) === String(itemId) ||
      String(item.product) === String(itemId)
  );

  if (!targetItem) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.ITEM_NOT_FOUND
    );
  }

  if (targetItem.status === 'Cancelled') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.ITEM_ALREADY_CANCELLED
    );
  }

  const effectiveItemStatus =
    targetItem.fulfillmentStatus || order.status;

  if (!CANCELLABLE_STATUSES.has(effectiveItemStatus)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.CANNOT_CANCEL
    );
  }

  const cleanReason = String(reason || '').trim();
  const now = new Date();

  if (order.stockDeducted !== false) {
    await restoreStockForOrderItems([targetItem]);
  }

  targetItem.status = 'Cancelled';
  targetItem.cancellationReason = cleanReason;
  targetItem.cancelledAt = now;

  const remainingActive = order.items.filter(
    (item) => item.status !== 'Cancelled'
  );
  const prevFinalTotal = Number(order.finalTotal || 0);

  if (remainingActive.length === 0) {
    order.status = 'Cancelled';
    order.cancellationReason = cleanReason;
    order.cancelledAt = now;
  } else {
    recalculateOrderTotalsAfterItemCancel(
      order,
      remainingActive
    );
  }

  if (order.paymentStatus === 'Paid') {
    const refundNow =
      remainingActive.length === 0
        ? Math.max(0, prevFinalTotal - Number(order.refundAmount || 0))
        : Math.max(0, prevFinalTotal - Number(order.finalTotal || 0));

    if (refundNow > 0) {
      await creditWallet({
        userId: order.user,
        amount: refundNow,
        source: 'ORDER_CANCEL',
        description: `Refund for cancelled item (${targetItem.name}) in ${order.orderNumber}`,
        orderId: order._id,
      });
      order.refundAmount = Number(order.refundAmount || 0) + refundNow;
      order.refundCredited = true;
      if (remainingActive.length === 0) {
        order.paymentStatus = 'Refunded';
      }
    }
  }

  await order.save();

  return order.toObject();
};

const RETURN_WINDOW_DAYS = 7;

// ======================================================
// VALIDATE RETURN SUBMISSION
// ======================================================

const validateReturnSubmission = (
  order,
  reason = '',
  item = null
) => {
  const cleanReason = String(reason || '')
    .trim()
    .replace(/\s+/g, ' ');

  if (!cleanReason) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.RETURN_REASON_REQUIRED
    );
  }

  if (cleanReason.length < 5) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.RETURN_REASON_TOO_SHORT
    );
  }

  if (cleanReason.length > 500) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.RETURN_REASON_TOO_LONG
    );
  }

  const effectiveStatus =
    item?.fulfillmentStatus || order.status;

  if (effectiveStatus !== 'Delivered') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.RETURN_ONLY_DELIVERED
    );
  }

  const deliveredAtRef =
    order.deliveredAt ||
    order.updatedAt ||
    order.createdAt;

  if (deliveredAtRef) {
    const windowMs =
      RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

    if (
      Date.now() - new Date(deliveredAtRef).getTime() >
      windowMs
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        ORDER_MESSAGES.RETURN_WINDOW_EXPIRED
      );
    }
  }

  return cleanReason;
};

// ======================================================
// RETURN DELIVERED ORDER (ALL ACTIVE ITEMS)
// ======================================================

export const returnUserOrder = async ({
  userId,
  orderId,
  reason = '',
}) => {
  validateObjectId(orderId, 'Order');

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  if (
    order.status === 'Returned' ||
    ['Requested', 'Approved', 'Completed'].includes(
      order.returnStatus
    )
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.RETURN_ALREADY_REQUESTED
    );
  }

  const cleanReason = validateReturnSubmission(
    order,
    reason
  );

  const activeItems = order.items.filter(
    (item) => item.status === 'Active'
  );

  if (activeItems.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.RETURN_ALREADY_REQUESTED
    );
  }

  const now = new Date();

  activeItems.forEach((item) => {
    item.status = 'Return Requested';
    item.returnReason = cleanReason;
    item.returnRequestedAt = now;
  });

  order.returnStatus = 'Requested';
  order.returnReason = cleanReason;
  order.returnRequestedAt = now;

  await order.save();

  return order.toObject();
};

// ======================================================
// RETURN SPECIFIC DELIVERED ORDER ITEM
// ======================================================

export const returnUserOrderItem = async ({
  userId,
  orderId,
  itemId,
  reason = '',
}) => {
  validateObjectId(orderId, 'Order');

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.NOT_FOUND
    );
  }

  const targetItem = order.items.find(
    (item) =>
      String(item._id) === String(itemId) ||
      String(item.product) === String(itemId)
  );

  if (!targetItem) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      ORDER_MESSAGES.ITEM_NOT_FOUND
    );
  }

  if (
    [
      'Return Requested',
      'Return Approved',
      'Returned',
    ].includes(targetItem.status)
  ) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.ITEM_RETURN_ALREADY_REQUESTED
    );
  }

  if (targetItem.status !== 'Active') {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ORDER_MESSAGES.ITEM_NOT_RETURNABLE
    );
  }

  const cleanReason = validateReturnSubmission(
    order,
    reason,
    targetItem
  );

  const now = new Date();

  targetItem.status = 'Return Requested';
  targetItem.returnReason = cleanReason;
  targetItem.returnRequestedAt = now;

  order.returnStatus = 'Requested';

  if (!order.returnReason) {
    order.returnReason = cleanReason;
  }

  order.returnRequestedAt =
    order.returnRequestedAt || now;

  await order.save();

  return order.toObject();
};
