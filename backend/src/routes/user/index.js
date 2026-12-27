// User Router: mount customer-facing feature route modules

import express from 'express';
import authRoutes from './auth/authRoutes.js';
import profileRoutes from './account/profileRoutes.js';
import addressRoutes from './account/addressRoutes.js';
import walletRoutes from './account/walletRoutes.js';
import categoryRoutes from './catalog/categoryRoutes.js';
import productRoutes from './catalog/productRoutes.js';
import cartRoutes from './shopping/cartRoutes.js';
import wishlistRoutes from './shopping/wishlistRoutes.js';
import couponRoutes from './shopping/couponRoutes.js';
import dealRoutes from './marketing/dealRoutes.js';
import orderRoutes from './shopping/orderRoutes.js';

const router = express.Router();

// --- Auth & Account ---
router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/addresses', addressRoutes);
router.use('/wallet', walletRoutes);

// --- Catalog ---
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);

// --- Shopping ---
router.use('/cart', cartRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/coupons', couponRoutes);
router.use('/orders', orderRoutes);

// --- Marketing ---
router.use('/deals', dealRoutes);

export default router;
