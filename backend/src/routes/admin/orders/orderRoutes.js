import express from 'express';
import {
  changeOrderStatus,
  getOrderDetails,
  getOrders,
} from '../../../controllers/admin/orders/orderController.js';
import { adminOnly, protectAdmin } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getOrders);
router.get('/:orderId', getOrderDetails);
router.patch('/:orderId/status', changeOrderStatus);

export default router;