// Order Routes: protected customer order placement, history, cancel/return, and invoice

import express from 'express';
import { protectUser } from '../../../middlewares/authMiddleware.js';
import { checkoutLimiter } from '../../../middlewares/securityMiddleware.js';
import {
  verifyRazorpayPayment, failRazorpayPayment, retryRazorpayPayment, retryOrderPaymentMethod,
  cancelOrder,
  cancelOrderItem,
  createOrder,
  downloadInvoice,
  downloadItemInvoice,
  getMyOrders,
  getOrderDetails,
  returnOrder,
  returnOrderItem,
} from '../../../controllers/user/shopping/orderController.js';

const router = express.Router();

router.use(protectUser);
router.post('/razorpay/verify', verifyRazorpayPayment);
router.post('/razorpay/fail', failRazorpayPayment);
router.post('/:id/razorpay/retry', retryRazorpayPayment);
router.post('/:id/payment-method', retryOrderPaymentMethod);
router.get('/', getMyOrders);
router.post('/', checkoutLimiter, createOrder);
router.get('/:id', getOrderDetails);
router.get('/:id/invoice', downloadInvoice);
router.get('/:id/items/:itemId/invoice', downloadItemInvoice);
router.patch('/:id/cancel', cancelOrder);
router.patch('/:id/items/:itemId/cancel', cancelOrderItem);
router.patch('/:id/return', returnOrder);
router.patch('/:id/items/:itemId/return', returnOrderItem);

export default router;