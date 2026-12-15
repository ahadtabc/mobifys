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
  const { cart, coupon, couponDiscount = 0, finalTotal } = verified;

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
      finalTotal,
      paymentMethod: normalizedMethod,
      paymentStatus: 'Pending',
      status: 'Placed',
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
export const listUserOrders = async (userId) =>
  Order.find({ user: userId }).sort({ createdAt: -1 }).lean();
