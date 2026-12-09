import express from 'express';
import {
  cancelOrder,
  createOrder,
  getMyOrderDetails,
  getMyOrders,
  returnOrder,
} from '../../../controllers/user/shopping/orderController.js';
import { protectUser } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectUser);

router.get('/', getMyOrders);
router.post('/', createOrder);
router.get('/:orderId', getMyOrderDetails);
router.patch('/:orderId/cancel', cancelOrder);
router.patch('/:orderId/return', returnOrder);

export default router;