
import express from 'express';

import adminAuthRoutes from './auth/adminAuthRoutes.js';
import adminProfileRoutes from './account/adminProfileRoutes.js';
import userManagementRoutes from './users/userManagementRoutes.js';

import categoryRoutes from './catalog/categoryRoutes.js';
import productRoutes from './catalog/productRoutes.js';
import reviewRoutes from './catalog/reviewRoutes.js';
import inventoryRoutes from './catalog/inventoryRoutes.js';

import couponRoutes from './marketing/couponRoutes.js';
import dealRoutes from './marketing/dealRoutes.js';

import orderRoutes from './orders/orderRoutes.js';

const router = express.Router();

// Authentication
router.use('/auth', adminAuthRoutes);

// Account
router.use('/profile', adminProfileRoutes);

// User Management
router.use('/users', userManagementRoutes);

// Catalog Management
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/reviews', reviewRoutes);
router.use('/inventory', inventoryRoutes);

// Marketing
router.use('/coupons', couponRoutes);
router.use('/deals', dealRoutes);

// Order Management
router.use('/orders', orderRoutes);

export default router;
