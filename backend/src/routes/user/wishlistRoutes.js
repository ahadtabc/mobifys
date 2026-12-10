// Wishlist Routes: fetch and toggle saved wishlist products

import express from 'express';
import {
  getWishlist,
  toggleWishlist,
} from '../../controllers/user/wishlistController.js';
import { protectUser } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectUser);

// --- Get Wishlist ---
router.get('/', getWishlist);

// --- Toggle ---
router.post('/toggle', toggleWishlist);

export default router;
