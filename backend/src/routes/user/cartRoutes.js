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

router.get('/', getCart);
router.post('/add', addToCart);
router.patch('/update', updateCartQuantity);
router.delete('/remove/:productId', deleteCartItem);

export default router;