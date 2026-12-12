// Order Routes: protected customer order placement and listing

import express from 'express';
import { protectUser } from '../../../middlewares/authMiddleware.js';
import { createOrder, getMyOrders } from '../../../controllers/user/shopping/orderController.js';

const router = express.Router();

router.use(protectUser);

router.get('/', getMyOrders);
router.post('/', createOrder);

export default router;
