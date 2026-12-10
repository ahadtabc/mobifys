// Cart Routes: view, add, update, and remove cart items

import express from 'express';
import {
  addToCart,
  deleteCartItem,
  getCart,
  updateCartQuantity,
} from '../../controllers/user/cartController.js';
import { protectUser } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectUser);

// --- Get Cart ---
router.get('/', getCart);

// --- Add ---
router.post('/add', addToCart);

// --- Update ---
router.patch('/update', updateCartQuantity);

// --- Delete ---
router.delete('/remove/:productId', deleteCartItem);

export default router;