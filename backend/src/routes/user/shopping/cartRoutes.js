// Cart Routes: protected shopping cart CRUD and checkout validation

import express from 'express';
import {
  addToCart,
  deleteCartItem,
  deleteSelectedItems,
  getCart,
  updateCartQuantity,
  updateSelection,
  validateCheckout,
} from '../../../controllers/user/shopping/cartController.js';
import { protectUser } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectUser);

// --- Cart Operations ---
router.get('/', getCart);
router.post('/add', addToCart);
router.patch('/update', updateCartQuantity);
router.patch('/selection', updateSelection);
router.delete('/remove/:productId', deleteCartItem);
router.delete('/remove-item/:itemId', deleteCartItem);
router.delete('/remove-selected', deleteSelectedItems);
router.post('/validate-checkout', validateCheckout);

export default router;