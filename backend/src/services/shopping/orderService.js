import mongoose from 'mongoose';
import Order, { generateOrderId, ORDER_STATUSES } from '../../models/Order.js';
import Address from '../../models/Address.js';
import Cart from '../../models/Cart.js';
import Product from '../../models/Product.js';
import Variant from '../../models/Variant.js';
import ApiError from '../../utils/ApiError.js';
import { validateObjectId } from '../../validators/authValidator.js';
import { getUserCart } from './cartService.js';
import { validateCouponForCartItems } from './couponService.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const TAX_RATE_PERCENT = 18;
export const FREE_SHIPPING_THRESHOLD = 5000;
export const STANDARD_SHIPPING_FEE = 199;

export const calculateOrderTotals = ({
  subtotalMrp = 0,
  subtotalSale = 0,
  couponDiscount = 0,
  includeTax = true,
}) => {
  const cleanMrp = Math.max(0, Number(subtotalMrp) || 0);
  const cleanSale = Math.max(0, Number(subtotalSale) || 0);
  const productDiscount = Math.max(0, cleanMrp - cleanSale);
  const cleanCoupon = Math.min(cleanSale, Math.max(0, Number(couponDiscount) || 0));
  const discountedSubtotal = Math.max(0, cleanSale - cleanCoupon);
  const taxRate = includeTax ? TAX_RATE_PERCENT : 0;
  const taxAmount = includeTax ? Math.round((discountedSubtotal * taxRate) / 100) : 0;
  const shippingFee =
    discountedSubtotal > 0 && discountedSubtotal < FREE_SHIPPING_THRESHOLD
      ? STANDARD_SHIPPING_FEE
      : 0;
  const finalAmount = Math.max(0, discountedSubtotal + taxAmount + shippingFee);

  return {
    subtotalMrp: cleanMrp,
    subtotalSale: cleanSale,
    productDiscount,
    couponDiscount: cleanCoupon,
    discountedSubtotal,
    taxRate,
    taxAmount,
    shippingFee,
    finalAmount,
  };
};

const adjustItemStock = async ({ productId, variantId, delta }) => {
  if (variantId && mongoose.Types.ObjectId.isValid(variantId)) {
    await Variant.updateOne(
      { _id: variantId },
      { $inc: { stock: delta } }
    );
    const activeVariants = await Variant.find({
      product: productId,
      isDeleted: false,
    })
      .select('stock')
      .lean();

    if (activeVariants.length > 0) {
      const totalVariantStock = activeVariants.reduce(
        (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
        0
      );
      await Product.updateOne(
        { _id: productId },
        { $set: { stock: totalVariantStock } }
      );
      return;
    }
  }

  await Product.updateOne(
    { _id: productId },
    { $inc: { stock: delta } }
  );
};

const resolveItemThumbnail = (product, selectedColor = '') => {
  if (selectedColor && Array.isArray(product?.colorImages)) {
    const match = product.colorImages.find(
      (g) => String(g.color || '').toLowerCase() === String(selectedColor).toLowerCase()
    );
    if (match?.images?.[0]) return match.images[0];
  }
  return product?.images?.[0] || '';
};

const syncAggregateOrderStatus = (order) => {
  const statuses = order.items.map((item) => item.itemStatus);
  if (statuses.every((s) => s === 'Cancelled')) {
    order.orderStatus = 'Cancelled';
    order.paymentStatus = 'Cancelled';
    if (!order.cancelledAt) order.cancelledAt = new Date();
    return;
  }
  if (statuses.every((s) => s === 'Returned')) {
    order.orderStatus = 'Returned';
    return;
  }
  if (statuses.some((s) => s === 'Return Requested')) {
    order.orderStatus = 'Return Requested';
    return;
  }
  const activeStatuses = statuses.filter((s) => s !== 'Cancelled' && s !== 'Returned');
  if (activeStatuses.length > 0 && activeStatuses.every((s) => s === 'Delivered')) {
    order.orderStatus = 'Delivered';
    order.paymentStatus = 'Paid';
    if (!order.deliveredAt) order.deliveredAt = new Date();
  }
};

export const placeCodOrder = async ({
  user,
  addressId,
  couponCode = '',
  includeTax = true,
}) => {
  validateObjectId(addressId, 'Shipping address');

  const address = await Address.findOne({
    _id: addressId,
    userId: user._id,
    status: 'active',
  }).lean();

  if (!address) {
    throw new ApiError(404, 'Selected shipping address was not found');
  }

  const cart = await getUserCart(user._id);
  if (!cart.items.length) {
    throw new ApiError(400, 'Your cart is empty');
  }
  if (cart.hasUnavailableItems || !cart.canCheckout) {
    throw new ApiError(
      400,
      'Some items in your cart are unavailable or exceed stock limits. Please review your cart.'
    );
  }

  let appliedCoupon = null;
  let couponDiscount = 0;
  if (couponCode && String(couponCode).trim()) {
    const couponResult = await validateCouponForCartItems({
      code: couponCode,
      items: cart.items,
      subtotalSale: cart.subtotalSale,
    });
    appliedCoupon = couponResult.coupon;
    couponDiscount = couponResult.discountAmount;
  }

  const totals = calculateOrderTotals({
    subtotalMrp: cart.subtotalMrp,
    subtotalSale: cart.subtotalSale,
    couponDiscount,
    includeTax: includeTax !== false,
  });

  // Verify live stock and atomically decrement before creating order
  const decremented = [];
  try {
    for (const item of cart.items) {
      if (item.variantId) {
        const updatedVariant = await Variant.findOneAndUpdate(
          {
            _id: item.variantId,
            isDeleted: false,
            isActive: true,
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { new: true }
        ).lean();

        if (!updatedVariant) {
          throw new ApiError(
            400,
            `${item.product.name} (${item.selectedColor || ''} ${item.selectedTier || ''}) no longer has ${item.quantity} unit(s) in stock`
          );
        }

        const siblingVariants = await Variant.find({
          product: item.product._id,
          isDeleted: false,
        })
          .select('stock')
          .lean();
        const totalStock = siblingVariants.reduce(
          (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
          0
        );
        await Product.updateOne(
          { _id: item.product._id },
          { $set: { stock: totalStock } }
        );
      } else {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.product._id,
            isDeleted: false,
            isListed: true,
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { new: true }
        ).lean();

        if (!updatedProduct) {
          throw new ApiError(
            400,
            `${item.product.name} no longer has ${item.quantity} unit(s) in stock`
          );
        }
      }

      decremented.push({
        productId: item.product._id,
        variantId: item.variantId || null,
        quantity: item.quantity,
      });
    }
  } catch (err) {
    for (const entry of decremented) {
      await adjustItemStock({
        productId: entry.productId,
        variantId: entry.variantId,
        delta: entry.quantity,
      }).catch(() => {});
    }
    throw err;
  }

  const orderItems = cart.items.map((item) => {
    const shareRatio = totals.subtotalSale > 0 ? item.lineSale / totals.subtotalSale : 0;
    const proportionalCoupon = Math.round(totals.couponDiscount * shareRatio);
    const taxableLine = Math.max(0, item.lineSale - proportionalCoupon);
    const itemTax = totals.taxRate > 0 ? Math.round((taxableLine * totals.taxRate) / 100) : 0;

    return {
      product: item.product._id,
      variant: item.variantId || null,
      name: item.product.name,
      sku: item.product.sku || '',
      image: resolveItemThumbnail(item.product, item.selectedColor),
      selectedColor: item.selectedColor || '',
      selectedTier: item.selectedTier || '',
      quantity: item.quantity,
      unitMrp: Number(item.product.regularPrice) || 0,
      unitSale: Number(item.product.salePrice) || 0,
      lineMrp: item.lineMrp,
      lineSale: item.lineSale,
      lineDiscount: item.lineSavings,
      taxRate: totals.taxRate,
      taxAmount: itemTax,
      itemStatus: 'Pending',
    };
  });

  let uniqueOrderId = generateOrderId();
  while (await Order.exists({ orderId: uniqueOrderId })) {
    uniqueOrderId = generateOrderId();
  }

  const order = await Order.create({
    orderId: uniqueOrderId,
    userId: user._id,
    items: orderItems,
    shippingAddress: {
      addressId: address._id,
      label: address.label || 'Home',
      recipientName: user.name || '',
      address: address.address,
      street: address.street || '',
      city: address.city,
      state: address.state || '',
      pin: address.pin,
      phone: address.phone,
    },
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
    subtotalMrp: totals.subtotalMrp,
    subtotalSale: totals.subtotalSale,
    productDiscount: totals.productDiscount,
    couponCode: appliedCoupon?.code || '',
    couponDiscount: totals.couponDiscount,
    taxRate: totals.taxRate,
    taxAmount: totals.taxAmount,
    shippingFee: totals.shippingFee,
    finalAmount: totals.finalAmount,
    orderStatus: 'Pending',
    statusHistory: [
      {
        status: 'Pending',
        note: 'Order placed via Cash on Delivery',
        updatedBy: 'user',
        at: new Date(),
      },
    ],
  });

  await Cart.updateOne({ userId: user._id }, { $set: { items: [] } });

  return order.toObject();
};

export const listUserOrders = async ({
  userId,
  page = 1,
  limit = 10,
  search = '',
  status = 'all',
}) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const cleanSearch = typeof search === 'string' ? search.trim() : '';
  const cleanStatus = typeof status === 'string' ? status.trim() : 'all';

  const query = { userId };

  if (cleanStatus && cleanStatus.toLowerCase() !== 'all') {
    query.orderStatus = cleanStatus;
  }

  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    query.$or = [
      { orderId: regex },
      { 'items.name': regex },
      { 'items.sku': regex },
    ];
  }

  const skip = (parsedPage - 1) * parsedLimit;
  const [totalOrders, orders] = await Promise.all([
    Order.countDocuments(query),
    Order.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
  ]);

  return {
    orders,
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(totalOrders / parsedLimit) || 1,
      totalOrders,
      limit: parsedLimit,
      showingFrom: totalOrders === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalOrders),
    },
  };
};

export const getUserOrderByOrderId = async ({ userId, orderId }) => {
  const cleanId = String(orderId || '').trim().toUpperCase();
  const filter = mongoose.Types.ObjectId.isValid(orderId)
    ? { _id: orderId, userId }
    : { orderId: cleanId, userId };

  const order = await Order.findOne(filter).lean();
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  return order;
};

export const cancelUserOrderOrItem = async ({
  userId,
  orderId,
  itemId = null,
  reason = '',
}) => {
  const cleanId = String(orderId || '').trim().toUpperCase();
  const filter = mongoose.Types.ObjectId.isValid(orderId)
    ? { _id: orderId, userId }
    : { orderId: cleanId, userId };

  const order = await Order.findOne(filter);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  const nonCancellableStatuses = ['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Return Requested', 'Returned'];
  if (nonCancellableStatuses.includes(order.orderStatus) && !itemId) {
    throw new ApiError(400, `Order cannot be cancelled once it is ${order.orderStatus}`);
  }

  const cleanReason = String(reason || '').trim().slice(0, 300);
  const now = new Date();

  const targetItems = itemId
    ? order.items.filter((item) => String(item._id) === String(itemId))
    : order.items.filter((item) => !nonCancellableStatuses.includes(item.itemStatus));

  if (targetItems.length === 0) {
    throw new ApiError(400, 'No eligible items available to cancel');
  }

  for (const item of targetItems) {
    if (nonCancellableStatuses.includes(item.itemStatus)) {
      throw new ApiError(400, `${item.name} cannot be cancelled in ${item.itemStatus} status`);
    }
    item.itemStatus = 'Cancelled';
    item.cancelReason = cleanReason;
    item.cancelledAt = now;

    await adjustItemStock({
      productId: item.product,
      variantId: item.variant,
      delta: item.quantity,
    });
  }

  if (!itemId) {
    order.orderStatus = 'Cancelled';
    order.paymentStatus = 'Cancelled';
    order.cancelReason = cleanReason;
    order.cancelledAt = now;
  } else {
    syncAggregateOrderStatus(order);
  }

  order.statusHistory.push({
    status: itemId ? 'Item Cancelled' : 'Cancelled',
    note: cleanReason || (itemId ? 'Item cancelled by customer' : 'Order cancelled by customer'),
    updatedBy: 'user',
    at: now,
  });

  await order.save();
  return order.toObject();
};

export const requestUserOrderReturn = async ({
  userId,
  orderId,
  itemId = null,
  reason = '',
}) => {
  const cleanReason = String(reason || '').trim();
  if (!cleanReason || cleanReason.length < 5) {
    throw new ApiError(400, 'Please provide a valid return reason (at least 5 characters)');
  }

  const cleanId = String(orderId || '').trim().toUpperCase();
  const filter = mongoose.Types.ObjectId.isValid(orderId)
    ? { _id: orderId, userId }
    : { orderId: cleanId, userId };

  const order = await Order.findOne(filter);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  const now = new Date();
  const targetItems = itemId
    ? order.items.filter((item) => String(item._id) === String(itemId))
    : order.items.filter((item) => item.itemStatus === 'Delivered');

  if (targetItems.length === 0) {
    throw new ApiError(400, 'Only delivered items are eligible for return');
  }

  for (const item of targetItems) {
    if (item.itemStatus !== 'Delivered') {
      throw new ApiError(400, `${item.name} must be delivered before requesting a return`);
    }
    item.itemStatus = 'Return Requested';
    item.returnReason = cleanReason.slice(0, 300);
    item.returnRequestedAt = now;
  }

  if (!itemId) {
    order.orderStatus = 'Return Requested';
    order.returnReason = cleanReason.slice(0, 300);
  } else {
    syncAggregateOrderStatus(order);
  }

  order.statusHistory.push({
    status: 'Return Requested',
    note: cleanReason.slice(0, 300),
    updatedBy: 'user',
    at: now,
  });

  await order.save();
  return order.toObject();
};

// ==========================================
// ADMIN ORDER SERVICES
// ==========================================

const ADMIN_SORT_MAP = {
  latest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  amount_desc: { finalAmount: -1, createdAt: -1 },
  amount_asc: { finalAmount: 1, createdAt: -1 },
};

export const listAdminOrders = async ({
  page = 1,
  limit = 10,
  search = '',
  status = 'all',
  sort = 'latest',
}) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const cleanSearch = typeof search === 'string' ? search.trim() : '';
  const cleanStatus = typeof status === 'string' ? status.trim() : 'all';
  const sortOrder = ADMIN_SORT_MAP[String(sort).toLowerCase()] || ADMIN_SORT_MAP.latest;

  const query = {};

  if (cleanStatus && cleanStatus.toLowerCase() !== 'all') {
    query.orderStatus = cleanStatus;
  }

  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    query.$or = [
      { orderId: regex },
      { 'shippingAddress.recipientName': regex },
      { 'shippingAddress.phone': regex },
      { 'shippingAddress.city': regex },
      { 'items.name': regex },
    ];
  }

  const skip = (parsedPage - 1) * parsedLimit;

  const [totalOrders, orders, totalAll, pendingCount, deliveredCount, cancelledCount] =
    await Promise.all([
      Order.countDocuments(query),
      Order.find(query)
        .populate('userId', 'name email phone profileImage')
        .sort(sortOrder)
        .skip(skip)
        .limit(parsedLimit)
        .lean(),
      Order.countDocuments({}),
      Order.countDocuments({ orderStatus: { $in: ['Pending', 'Confirmed', 'Shipped', 'Out for Delivery'] } }),
      Order.countDocuments({ orderStatus: 'Delivered' }),
      Order.countDocuments({ orderStatus: 'Cancelled' }),
    ]);

  return {
    orders,
    stats: {
      total: totalAll,
      active: pendingCount,
      delivered: deliveredCount,
      cancelled: cancelledCount,
    },
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(totalOrders / parsedLimit) || 1,
      totalOrders,
      limit: parsedLimit,
      showingFrom: totalOrders === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalOrders),
    },
  };
};

export const getAdminOrderDetails = async (orderId) => {
  const cleanId = String(orderId || '').trim().toUpperCase();
  const filter = mongoose.Types.ObjectId.isValid(orderId)
    ? { _id: orderId }
    : { orderId: cleanId };

  const order = await Order.findOne(filter)
    .populate('userId', 'name email phone profileImage createdAt')
    .lean();

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  return order;
};

export const updateAdminOrderStatus = async ({
  orderId,
  status,
  note = '',
}) => {
  if (!ORDER_STATUSES.includes(status)) {
    throw new ApiError(400, `Invalid order status: ${status}`);
  }

  const cleanId = String(orderId || '').trim().toUpperCase();
  const filter = mongoose.Types.ObjectId.isValid(orderId)
    ? { _id: orderId }
    : { orderId: cleanId };

  const order = await Order.findOne(filter);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  if (order.orderStatus === 'Cancelled' && status !== 'Cancelled') {
    throw new ApiError(400, 'Cancelled orders cannot be reopened');
  }

  const now = new Date();
  const cleanNote = String(note || '').trim().slice(0, 300);

  // Restock items if transitioning into Cancelled or Returned
  if (
    (status === 'Cancelled' && order.orderStatus !== 'Cancelled') ||
    (status === 'Returned' && order.orderStatus !== 'Returned')
  ) {
    for (const item of order.items) {
      if (item.itemStatus !== 'Cancelled' && item.itemStatus !== 'Returned') {
        await adjustItemStock({
          productId: item.product,
          variantId: item.variant,
          delta: item.quantity,
        });
        item.itemStatus = status;
        if (status === 'Cancelled') {
          item.cancelledAt = now;
          if (cleanNote && !item.cancelReason) item.cancelReason = cleanNote;
        }
        if (status === 'Returned') {
          item.returnedAt = now;
        }
      }
    }
    if (status === 'Cancelled') {
      order.paymentStatus = 'Cancelled';
      order.cancelledAt = now;
      if (cleanNote) order.cancelReason = cleanNote;
    }
  } else {
    for (const item of order.items) {
      if (item.itemStatus !== 'Cancelled' && item.itemStatus !== 'Returned') {
        item.itemStatus = status;
      }
    }
    if (status === 'Delivered') {
      order.paymentStatus = 'Paid';
      order.deliveredAt = now;
    }
  }

  order.orderStatus = status;
  order.statusHistory.push({
    status,
    note: cleanNote || `Status updated to ${status} by Admin`,
    updatedBy: 'admin',
    at: now,
  });

  await order.save();
  return getAdminOrderDetails(order._id);
};