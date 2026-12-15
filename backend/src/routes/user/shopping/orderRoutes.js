// Order Routes: protected customer order placement, history, cancel/return, and invoice

import express from 'express';
import { protectUser } from '../../../middlewares/authMiddleware.js';
import {
  cancelOrder,
  cancelOrderItem,
  createOrder,
  downloadInvoice,
  getMyOrders,
  getOrderDetails,
  returnOrder,
} from '../../../controllers/user/shopping/orderController.js';

const router = express.Router();

router.use(protectUser);

router.get('/', getMyOrders);
router.post('/', createOrder);
router.get('/:id', getOrderDetails);
router.get('/:id/invoice', downloadInvoice);
router.patch('/:id/cancel', cancelOrder);
router.patch('/:id/items/:itemId/cancel', cancelOrderItem);
router.patch('/:id/return', returnOrder);

export default router;