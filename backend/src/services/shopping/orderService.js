// Order Service: validate checkout inventory, create orders, and deduct stock after placement

import crypto from 'crypto';
import Address from '../../models/Address.js';
import Cart from '../../models/Cart.js';
import Order from '../../models/Order.js';
import Product from '../../models/Product.js';
import User from '../../models/User.js';
import Variant from '../../models/Variant.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { ORDER_MESSAGES } from '../../constants/messages.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { getUserCart, validateCartForCheckout } from './cartService.js';

const generateOrderNumber = () => {
  const stamp = Date.now().toString(36).toUpperCase();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `MOB-${stamp}-${suffix}`;
};

const rollbackStockDecrements = async (decremented = []) => {
  for (const entry of decremented) {
    if (entry.type === 'variant') {
      await Variant.updateOne(
        { _id: entry.variantId },
        { $inc: { stock: entry.quantity } }
      ).catch(() => {});
      if (entry.syncProductStock) {
        await Product.updateOne(
          { _id: entry.productId },
          { $inc: { stock: entry.quantity } }
        ).catch(() => {});
      }
    } else {
      await Product.updateOne(
        { _id: entry.productId },
        { $inc: { stock: entry.quantity } }
      ).catch(() => {});
    }
  }
};

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const CANCELLABLE_STATUSES = new Set(['Pending', 'Placed', 'Confirmed']);

export const restoreStockForOrderItems = async (items = []) => {
  for (const item of items) {
    const qty = Number(item.quantity) || 0;
    if (qty <= 0) continue;

    if (item.variantId) {
      const updatedVariant = await Variant.findOneAndUpdate(
        { _id: item.variantId },
        { $inc: { stock: qty } },
        { returnDocument: 'after' }
      );
      if (updatedVariant?.isFeatured) {
        await Product.updateOne(
          { _id: item.product },
          { $set: { stock: updatedVariant.stock } }
        );
      }
    } else {
      await Product.updateOne(
        { _id: item.product },
        { $inc: { stock: qty } }
      );
    }
  }
};

// --- Place Order ---
export const placeUserOrder = async ({
  userId,
  addressId,
  couponCode = '',
  paymentMethod = 'COD',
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
  if (normalizedMethod !== 'COD') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.UNSUPPORTED_PAYMENT);
  }

  const verified = await validateCartForCheckout({ userId, couponCode });
  const {
    cart,
    coupon,
    couponDiscount = 0,
    taxAmount = 0,
    shippingFee = 0,
    finalTotal,
  } = verified;

  const orderItems = cart.items.map((item) => ({
    product: item.product._id,
    variantId: item.variantId || null,
    name: item.product.name,
    sku: item.product.sku || '',
    image: item.product.images?.[0] || '',
    selectedColor: item.selectedColor || '',
    selectedTier: item.selectedTier || '',
    quantity: item.quantity,
    regularPrice: item.product.regularPrice,
    salePrice: item.product.salePrice,
    lineTotal: item.lineSale,
    status: 'Active',
  }));

  let order;
  try {
    order = await Order.create({
      orderNumber: generateOrderNumber(),
      user: userId,
      items: orderItems,
      shippingAddress: {
        label: address.label || 'Home',
        recipientName: user?.name || '',
        phone: address.phone,
        address: address.address,
        street: address.street || '',
        city: address.city,
        state: address.state || '',
        pin: address.pin,
      },
      coupon: coupon
        ? {
            code: coupon.code,
            title: coupon.title || '',
            discountAmount: couponDiscount,
          }
        : { code: '', title: '', discountAmount: 0 },
      subtotalMrp: cart.subtotalMrp,
      subtotalSale: cart.subtotalSale,
      totalDiscount: cart.totalDiscount,
      couponDiscount,
      taxAmount,
      shippingFee,
      finalTotal,
      paymentMethod: normalizedMethod,
      paymentStatus: 'Pending',
      status: 'Pending',
    });
  } catch (err) {
    throw err;
  }

  // Deduct stock only after the order document is successfully created.
  const decremented = [];
  try {
    for (const item of cart.items) {
      if (item.variantId) {
        const updatedVariant = await Variant.findOneAndUpdate(
          {
            _id: item.variantId,
            isDeleted: false,
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { returnDocument: 'after' }
        );

        if (!updatedVariant) {
          throw new ApiError(
            HTTP_STATUS.CONFLICT,
            ORDER_MESSAGES.insufficientStock(item.product.name)
          );
        }

        let syncProductStock = false;
        if (updatedVariant.isFeatured) {
          await Product.updateOne(
            { _id: item.product._id },
            { $set: { stock: updatedVariant.stock } }
          );
          syncProductStock = true;
        }

        decremented.push({
          type: 'variant',
          variantId: item.variantId,
          productId: item.product._id,
          quantity: item.quantity,
          syncProductStock,
        });
      } else {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.product._id,
            isDeleted: false,
            isListed: true,
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { returnDocument: 'after' }
        );

        if (!updatedProduct) {
          throw new ApiError(
            HTTP_STATUS.CONFLICT,
            ORDER_MESSAGES.insufficientStock(item.product.name)
          );
        }

        decremented.push({
          type: 'product',
          productId: item.product._id,
          quantity: item.quantity,
        });
      }
    }
  } catch (err) {
    await rollbackStockDecrements(decremented);
    await Order.deleteOne({ _id: order._id }).catch(() => {});
    throw err;
  }

  await Cart.updateOne({ userId }, { $set: { items: [] } });
  const emptyCart = await getUserCart(userId);

  return {
    order,
    cart: emptyCart,
  };
};

// --- List User Orders ---
export const listUserOrders = async ({
  userId,
  search = '',
  status = '',
  page = 1,
  limit = 10,
}) => {
  const filter = { user: userId };

  const cleanStatus = String(status || '').trim();
  if (cleanStatus && cleanStatus !== 'All') {
    filter.status = cleanStatus;
  }

  const cleanSearch = String(search || '').trim();
  if (cleanSearch) {
    const regex = new RegExp(escapeRegex(cleanSearch), 'i');
    filter.$or = [
      { orderNumber: regex },
      { 'items.name': regex },
      { 'shippingAddress.city': regex },
    ];
  }

  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const perPage = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (currentPage - 1) * perPage;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(perPage)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: {
      total,
      page: currentPage,
      limit: perPage,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    },
  };
};

// --- Get Order Detail ---
export const getUserOrderById = async ({ userId, orderId }) => {
  validateObjectId(orderId, 'Order');
  const order = await Order.findOne({ _id: orderId, user: userId }).lean();
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  return order;
};

// --- Cancel Entire Order ---
export const cancelUserOrder = async ({ userId, orderId, reason = '' }) => {
  validateObjectId(orderId, 'Order');
  const order = await Order.findOne({ _id: orderId, user: userId });

  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  if (!CANCELLABLE_STATUSES.has(order.status)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.CANNOT_CANCEL);
  }

  const cleanReason = String(reason || '').trim();
  const now = new Date();
  const activeItems = order.items.filter((item) => item.status !== 'Cancelled');

  await restoreStockForOrderItems(activeItems);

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
  await order.save();

  return order.toObject();
};

// --- Cancel Single Order Item ---
export const cancelUserOrderItem = async ({
  userId,
  orderId,
  itemId,
  reason = '',
}) => {
  validateObjectId(orderId, 'Order');
  const order = await Order.findOne({ _id: orderId, user: userId });

  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  if (!CANCELLABLE_STATUSES.has(order.status)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.CANNOT_CANCEL);
  }

  const targetItem = order.items.find(
    (item) =>
      String(item._id) === String(itemId) ||
      String(item.product) === String(itemId)
  );
  if (!targetItem) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.ITEM_NOT_FOUND);
  }
  if (targetItem.status === 'Cancelled') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.ITEM_ALREADY_CANCELLED);
  }

  const cleanReason = String(reason || '').trim();
  const now = new Date();

  await restoreStockForOrderItems([targetItem]);

  targetItem.status = 'Cancelled';
  targetItem.cancellationReason = cleanReason;
  targetItem.cancelledAt = now;

  const remainingActive = order.items.filter((item) => item.status !== 'Cancelled');
  if (remainingActive.length === 0) {
    order.status = 'Cancelled';
    order.cancellationReason = cleanReason;
    order.cancelledAt = now;
  } else {
    const subtotalMrp = remainingActive.reduce(
      (sum, item) => sum + (Number(item.regularPrice) || 0) * item.quantity,
      0
    );
    const subtotalSale = remainingActive.reduce(
      (sum, item) => sum + (Number(item.lineTotal) || 0),
      0
    );
    const totalDiscount = Math.max(0, subtotalMrp - subtotalSale);
    const couponDiscount = Math.min(Number(order.couponDiscount) || 0, subtotalSale);

    order.subtotalMrp = subtotalMrp;
    order.subtotalSale = subtotalSale;
    order.totalDiscount = totalDiscount;
    order.couponDiscount = couponDiscount;
    order.finalTotal = Math.max(
      0,
      subtotalSale - couponDiscount + (order.taxAmount || 0) + (order.shippingFee || 0)
    );
  }

  await order.save();
  return order.toObject();
};

// --- Return Delivered Order ---
export const returnUserOrder = async ({ userId, orderId, reason = '' }) => {
  validateObjectId(orderId, 'Order');
  const cleanReason = String(reason || '').trim();
  if (!cleanReason) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_REASON_REQUIRED);
  }

  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.NOT_FOUND);
  }
  if (order.status === 'Returned') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_ALREADY_REQUESTED);
  }
  if (order.status !== 'Delivered') {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ORDER_MESSAGES.RETURN_ONLY_DELIVERED);
  }

  order.status = 'Returned';
  order.returnReason = cleanReason;
  order.returnedAt = new Date();
  await order.save();

  return order.toObject();
};
