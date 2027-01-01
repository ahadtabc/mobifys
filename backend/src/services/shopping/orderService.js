// Order Service: place user orders, list orders, and fetch order details.
// Payment retries, cancellations, and returns live in dedicated sibling services.

import Address from '../../models/Address.js';
import Cart from '../../models/Cart.js';
import Coupon from '../../models/Coupon.js';
import Offer from '../../models/Offer.js';
import Order from '../../models/Order.js';
import User from '../../models/User.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { debitWallet } from '../account/walletService.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { getUserCart, validateCartForCheckout } from './cartService.js';
import { buildPaginationMeta, parsePagination } from '../../utils/queryHelpers.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';
import {
  deductStockForCartItems,
  findUnavailableOrderItems,
} from './orderStockService.js';
import { runInTransaction } from '../../utils/transaction.js';
import {
  createRazorpayOrder,
  RAZORPAY_MAX_AMOUNT_INR,
} from './razorpayService.js';
import {
  USER_ORDER_SORT_MAP,
  buildOrderItemsFromCart,
  buildShippingSnapshot,
  buildUserOrderFilter,
  generateOrderNumber,
} from './orderHelpers.js';
import { cancelExpiredUnpaidRazorpayOrders } from './orderPaymentService.js';

export {
  deductStockForCartItems,
  restoreStockForOrderItems,
} from './orderStockService.js';
export { recalculateOrderTotalsAfterItemCancel } from './orderHelpers.js';
export {
  cancelExpiredUnpaidRazorpayOrders,
  markRazorpayPaymentFailed,
  retryOrderWithPaymentMethod,
  retryRazorpayOrderPayment,
  verifyRazorpayOrderPayment,
} from './orderPaymentService.js';
export {
  cancelUserOrder,
  cancelUserOrderItem,
  returnUserOrder,
  returnUserOrderItem,
} from './orderReturnService.js';

const getCouponIdsToTrack = (coupon) => {
  if (Array.isArray(coupon?._ids) && coupon._ids.length > 0) return coupon._ids;
  return coupon?._id ? [coupon._id] : [];
};

const incrementUsageAndDeactivateIfMaxed = async (Model, ids, options) => {
  if (!ids.length) return false;
  await Model.updateMany({ _id: { $in: ids } }, { $inc: { usageCount: 1 } }, options);
  await Model.updateMany(
    {
      _id: { $in: ids },
      usageLimit: { $gt: 0 },
      $expr: { $gte: ['$usageCount', '$usageLimit'] },
    },
    { $set: { isActive: false } },
    options
  );
  return true;
};

/**
 * Validate checkout cart, create an order, deduct stock (for COD/Wallet), and clear purchased items.
 */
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
    Address.findOne({ _id: addressId, userId, status: 'active' }).lean(),
  ]);

  if (!address) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.ADDRESS_NOT_FOUND);
  }

  const normalizedMethod = String(paymentMethod || 'COD').toUpperCase();
  if (!['COD', 'RAZORPAY', 'WALLET'].includes(normalizedMethod)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.UNSUPPORTED_PAYMENT);
  }

  const verified = await validateCartForCheckout({ userId, couponCode, selectedItemIds });
  const {
    cart,
    coupon,
    couponDiscount = 0,
    referralDiscount = 0,
    taxAmount = 0,
    shippingFee = 0,
    finalTotal,
  } = verified;

  if (normalizedMethod === 'RAZORPAY' && finalTotal > RAZORPAY_MAX_AMOUNT_INR) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      `Online payment via Razorpay is limited to ₹${RAZORPAY_MAX_AMOUNT_INR.toLocaleString('en-IN')} per order. Please use Cash on Delivery (COD) or Wallet.`
    );
  }

  const couponIds = getCouponIdsToTrack(coupon);
  const appliedOfferIds = [
    ...new Set((cart.items || []).map((item) => item.appliedOffer?._id).filter(Boolean).map(String)),
  ];

  const orderNumber = generateOrderNumber();
  const orderDoc = {
    orderNumber,
    orderId: orderNumber,
    user: userId,
    items: buildOrderItemsFromCart(cart.items),
    shippingAddress: buildShippingSnapshot(address, user),
    coupon: coupon
      ? { code: coupon.code, title: coupon.title || '', discountAmount: couponDiscount }
      : { code: '', title: '', discountAmount: 0 },
    subtotalMrp: cart.subtotalMrp,
    subtotalSale: cart.subtotalSale,
    totalDiscount: cart.totalDiscount + referralDiscount,
    couponDiscount,
    appliedOfferIds,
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

  // Commit order + stock deduction + coupon/offer usage + cart cleanup atomically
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

      if (normalizedMethod !== 'RAZORPAY') {
        couponCounted = await incrementUsageAndDeactivateIfMaxed(Coupon, couponIds, options);
        offerCounted = await incrementUsageAndDeactivateIfMaxed(Offer, appliedOfferIds, options);
        await deductStockForCartItems(cart.items, session);
      }

      const orderedItemIds = (cart.items || []).map((item) => item._id).filter(Boolean);
      const cartUpdate =
        orderedItemIds.length > 0
          ? { $pull: { items: { _id: { $in: orderedItemIds } } } }
          : { $set: { items: [] } };
      await Cart.updateOne({ userId }, cartUpdate, options);

      return createdOrder;
    } catch (err) {
      // Manual compensation when MongoDB runs standalone without replica-set transactions
      if (!session) {
        if (createdOrder) {
          await Order.deleteOne({ _id: createdOrder._id }).catch(() => {});
        }
        if (couponCounted && couponIds.length > 0) {
          await Coupon.updateMany({ _id: { $in: couponIds } }, { $inc: { usageCount: -1 } }).catch(() => {});
        }
        if (offerCounted && appliedOfferIds.length > 0) {
          await Offer.updateMany({ _id: { $in: appliedOfferIds } }, { $inc: { usageCount: -1 } }).catch(() => {});
        }
      }
      throw err;
    }
  });

  invalidateStorefrontCatalogCache({
    scope: 'order',
    productIds: cart.items.map((item) => String(item.product._id)),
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

  return { order, cart: emptyCart, razorpayOrder };
};

const isUnpaidRetryCandidate = (order) =>
  Boolean(
    order &&
      order.paymentMethod === 'RAZORPAY' &&
      order.paymentStatus !== 'Paid' &&
      order.status !== 'Cancelled' &&
      !(order.status === 'Returned' && order.paymentStatus === 'Refunded') &&
      order.stockDeducted === false
  );

const annotateUnpaidRetryStock = async (orders = []) => {
  if (!Array.isArray(orders) || orders.length === 0) return orders;

  return Promise.all(
    orders.map(async (order) => {
      if (!isUnpaidRetryCandidate(order)) return order;
      const unavailable = await findUnavailableOrderItems(order.items);
      return {
        ...order,
        isRetryStockUnavailable: unavailable.length > 0,
        unavailableItems: unavailable.map((entry) => entry.name),
      };
    })
  );
};

/**
 * List paginated orders for a user with optional status filter, search, and sort.
 */
export const listUserOrders = async ({
  userId,
  search = '',
  status = '',
  sort = 'newest',
  page = 1,
  limit = 10,
}) => {
  await cancelExpiredUnpaidRazorpayOrders(userId);

  const filter = buildUserOrderFilter({ userId, status, search });
  const { page: currentPage, limit: perPage, skip } = parsePagination(page, limit, 50);
  const sortQuery = USER_ORDER_SORT_MAP[sort] || USER_ORDER_SORT_MAP.newest;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort(sortQuery).skip(skip).limit(perPage).lean(),
    Order.countDocuments(filter),
  ]);

  const annotatedOrders = await annotateUnpaidRetryStock(orders);

  return {
    orders: annotatedOrders,
    pagination: buildPaginationMeta(total, currentPage, perPage),
  };
};

/**
 * Fetch a single order belonging to a user.
 */
export const getUserOrderById = async ({ userId, orderId }) => {
  validateObjectId(orderId, 'Order');
  await cancelExpiredUnpaidRazorpayOrders(userId);

  const order = await Order.findOne({ _id: orderId, user: userId }).lean();
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  const [annotatedOrder] = await annotateUnpaidRetryStock([order]);
  return annotatedOrder;
};
