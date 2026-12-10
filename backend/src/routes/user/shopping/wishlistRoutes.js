// Wishlist Routes: fetch and toggle user wishlist items

import express from 'express';
import {
  getWishlist,
  toggleWishlist,
} from '../../../controllers/user/shopping/wishlistController.js';
import { protectUser } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectUser);

// --- Wishlist Operations ---
router.get('/', getWishlist);
router.post('/toggle', toggleWishlist);

export default router;
