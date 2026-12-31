// Order Controller: place orders, manage cancellations/returns, and download invoices

import ApiError from '../../../utils/ApiError.js';
import { ORDER_MESSAGES } from '../../../constants/messages.js';
import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import {
  cancelUserOrder,
  cancelUserOrderItem,
  getUserOrderById,
  listUserOrders,
  placeUserOrder,
  returnUserOrder,
  returnUserOrderItem,
  verifyRazorpayOrderPayment, 
  markRazorpayPaymentFailed, 
  retryRazorpayOrderPayment,
  retryOrderWithPaymentMethod,
} from '../../../services/shopping/orderService.js';
import { generateOrderInvoicePdf } from '../../../services/shopping/invoiceService.js';


// --- Place Order ---
export const createOrder = asyncHandler(async (req, res) => {
  const result = await placeUserOrder({
    userId: req.user._id,
    addressId: req.body.addressId,
    couponCode: req.body.couponCode,
    paymentMethod: req.body.paymentMethod,
    selectedItemIds: req.body.selectedItemIds,
  });

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: ORDER_MESSAGES.PLACED,
    ...result,
  });
});

// --- List Orders (with search & pagination) ---
export const getMyOrders = asyncHandler(async (req, res) => {
  const result = await listUserOrders({
    userId: req.user._id,
    search: req.query.search,
    status: req.query.status,
    sort: req.query.sort,
    page: req.query.page,
    limit: req.query.limit,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Order Detail ---
export const getOrderDetails = asyncHandler(async (req, res) => {
  const order = await getUserOrderById({
    userId: req.user._id,
    orderId: req.params.id,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    order,
  });
});

// --- Cancel Entire Order ---
export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await cancelUserOrder({
    userId: req.user._id,
    orderId: req.params.id,
    reason: req.body?.reason,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: ORDER_MESSAGES.CANCELLED,
    order,
  });
});

// --- Cancel Specific Order Item ---
export const cancelOrderItem = asyncHandler(async (req, res) => {
  const order = await cancelUserOrderItem({
    userId: req.user._id,
    orderId: req.params.id,
    itemId: req.params.itemId,
    reason: req.body?.reason,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: ORDER_MESSAGES.ITEM_CANCELLED,
    order,
  });
});

// --- Return Delivered Order ---
export const returnOrder = asyncHandler(async (req, res) => {
  const order = await returnUserOrder({
    userId: req.user._id,
    orderId: req.params.id,
    reason: req.body?.reason,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: ORDER_MESSAGES.RETURNED,
    order,
  });
});

// --- Return Specific Delivered Order Item ---
export const returnOrderItem = asyncHandler(async (req, res) => {
  const order = await returnUserOrderItem({
    userId: req.user._id,
    orderId: req.params.id,
    itemId: req.params.itemId,
    reason: req.body?.reason,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: ORDER_MESSAGES.RETURNED,
    order,
  });
});

// --- Download Full Order PDF Invoice ---
export const downloadInvoice = asyncHandler(async (req, res) => {
  const order = await getUserOrderById({
    userId: req.user._id,
    orderId: req.params.id,
  });

  const pdfBuffer = await generateOrderInvoicePdf(order);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Mobifys-Invoice-${order.orderNumber}.pdf"`
  );
  res.send(pdfBuffer);
});

// --- Download Individual Item PDF Invoice ---
export const downloadItemInvoice = asyncHandler(async (req, res) => {
  const order = await getUserOrderById({
    userId: req.user._id,
    orderId: req.params.id,
  });

  const { itemId } = req.params;
  const targetItem = (order.items || []).find(
    (entry) =>
      String(entry._id) === String(itemId) ||
      String(entry.product) === String(itemId)
  );
  if (!targetItem) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, ORDER_MESSAGES.ITEM_NOT_FOUND);
  }

  const pdfBuffer = await generateOrderInvoicePdf(order, { item: targetItem });
  const variantSuffix = [targetItem.selectedColor, targetItem.selectedTier]
    .filter(Boolean)
    .join('-');
  const itemToken = [targetItem.sku || targetItem.name || 'ITEM', variantSuffix]
    .filter(Boolean)
    .join('-')
    .trim()
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Mobifys-Invoice-${order.orderNumber}-${itemToken || 'ITEM'}.pdf"`
  );
  res.send(pdfBuffer);
});

// --- Verify Razorpay Payment ---
export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const order = await verifyRazorpayOrderPayment({
    userId: req.user._id,
    orderId: req.body.orderId,
    razorpayOrderId: req.body.razorpay_order_id,
    razorpayPaymentId: req.body.razorpay_payment_id,
    razorpaySignature: req.body.razorpay_signature,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Payment verified successfully',
    order,
  });
});

// --- Mark Razorpay Payment Failed ---
export const failRazorpayPayment = asyncHandler(async (req, res) => {
  const order = await markRazorpayPaymentFailed({
    userId: req.user._id,
    orderId: req.body.orderId,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Payment marked as failed',
    order,
  });
});

// --- Retry Razorpay Payment ---
export const retryRazorpayPayment = asyncHandler(async (req, res) => {
  const result = await retryRazorpayOrderPayment({
    userId: req.user._id,
    orderId: req.params.id,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});

// --- Switch / Retry Order Payment Method (COD / RAZORPAY / WALLET) ---
export const retryOrderPaymentMethod = asyncHandler(async (req, res) => {
  const result = await retryOrderWithPaymentMethod({
    userId: req.user._id,
    orderId: req.params.id,
    paymentMethod: req.body.paymentMethod,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...result,
  });
});