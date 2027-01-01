// Order Model: placed orders, line items, shipping snapshot, and payment status

import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Variant',
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      type: String,
      default: '',
    },
    selectedColor: {
      type: String,
      trim: true,
      default: '',
    },
    selectedTier: {
      type: String,
      trim: true,
      default: '',
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    regularPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    salePrice: {
      type: Number,
      required: true,
      min: 0,
    },
        lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: [
        'Active',
        'Cancelled',
        'Return Requested',
        'Return Approved',
        'Return Rejected',
        'Returned',
      ],
      default: 'Active',
    },
    fulfillmentStatus: {
      type: String,
      enum: [
        'Pending',
        'Placed',
        'Confirmed',
        'Packed',
        'Shipped',
        'Out for Delivery',
        'Delivered',
        null,
      ],
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    returnReason: {
      type: String,
      trim: true,
      default: '',
    },
    returnRequestedAt: {
      type: Date,
      default: null,
    },
    returnReviewedAt: {
      type: Date,
      default: null,
    },
    returnAdminNote: {
      type: String,
      trim: true,
      default: '',
    },
    returnedAt: {
      type: Date,
      default: null,
    },
    // Snapshot of the buyer's review removed when this return completed
    // (shown on the admin return page for reference).
    returnedReview: {
      rating: { type: Number },
      comment: { type: String, default: '' },
      userName: { type: String, default: '' },
      createdAt: { type: Date },
    },
  }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    orderId: {
      type: String,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
    },
    shippingAddress: {
      label: { type: String, default: 'Home' },
      recipientName: { type: String, default: '' },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      street: { type: String, default: '' },
      city: { type: String, required: true },
      state: { type: String, default: '' },
      pin: { type: String, required: true },
    },
    coupon: {
      code: { type: String, default: '' },
      title: { type: String, default: '' },
      discountAmount: { type: Number, default: 0 },
    },
    subtotalMrp: {
      type: Number,
      required: true,
      min: 0,
    },
    subtotalSale: {
      type: Number,
      required: true,
      min: 0,
    },
    totalDiscount: {
      type: Number,
      default: 0,
      min: 0,
    },
        couponDiscount: {
      type: Number,
      default: 0,
      min: 0,
    },
    appliedOfferIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Offer',
      },
    ],
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    shippingFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    finalTotal: {
      type: Number,
      required: true,
      min: 0,
    },
       paymentMethod: {
      type: String,
      enum: ['COD', 'RAZORPAY', 'WALLET'],
      default: 'COD',
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed', 'Refunded'],
      default: 'Pending',
    },
    razorpayOrderId: {
      type: String,
      default: '',
    },
    razorpayPaymentId: {
      type: String,
      default: '',
    },
    walletAmountUsed: {
      type: Number,
      default: 0,
      min: 0,
    },
    stockDeducted: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: [
        'Pending',
        'Placed',
        'Confirmed',
        'Packed',
        'Shipped',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
        'Returned',
      ],
      default: 'Pending',
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    returnStatus: {
      type: String,
      enum: ['None', 'Requested', 'Approved', 'Rejected', 'Completed'],
      default: 'None',
    },
    returnReason: {
      type: String,
      trim: true,
      default: '',
    },
    returnRequestedAt: {
      type: Date,
      default: null,
    },
    returnReviewedAt: {
      type: Date,
      default: null,
    },
    returnAdminNote: {
      type: String,
      trim: true,
      default: '',
    },
    returnedAt: {
      type: Date,
      default: null,
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    refundCredited: {
      type: Boolean,
      default: false,
    },
    packedAt: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

const Order = mongoose.model('Order', orderSchema);

// Drop legacy unique index on orderId if present from an earlier schema
mongoose.connection.once('open', () => {
  Order.collection.dropIndex('orderId_1').catch(() => {});
});

export default Order;
