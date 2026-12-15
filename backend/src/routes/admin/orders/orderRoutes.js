// Admin Order Routes: protected endpoints for admin order management

import express from 'express';
import { adminOnly, protectAdmin } from '../../../middlewares/authMiddleware.js';
import {
  changeAdminOrderStatus,
  getAdminOrderDetails,
  getAdminOrders,
} from '../../../controllers/admin/orders/orderController.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getAdminOrders);
router.get('/:id', getAdminOrderDetails);
router.patch('/:id/status', changeAdminOrderStatus);

export default router;