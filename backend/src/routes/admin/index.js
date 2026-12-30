// Admin Router: aggregate all admin sub-routers under /api/admin

import express from 'express';
import adminAuthRoutes from './auth/adminAuthRoutes.js';
import adminProfileRoutes from './account/adminProfileRoutes.js';
import userManagementRoutes from './users/userManagementRoutes.js';
import categoryRoutes from './catalog/categoryRoutes.js';
import brandRoutes from './catalog/brandRoutes.js';
import productRoutes from './catalog/productRoutes.js';
import inventoryRoutes from './catalog/inventoryRoutes.js';
import reviewRoutes from './catalog/reviewRoutes.js';
import couponRoutes from './marketing/couponRoutes.js';
import dealRoutes from './marketing/dealRoutes.js';
import offerRoutes from './marketing/offerRoutes.js';
import orderRoutes from './orders/orderRoutes.js';
import returnRoutes from './orders/returnRoutes.js';
import reportRoutes from './orders/reportRoutes.js';
import dashboardRoutes from './orders/dashboardRoutes.js';

const router = express.Router();

// --- Routes ---
router.use('/auth', adminAuthRoutes);
router.use('/profile', adminProfileRoutes);
router.use('/users', userManagementRoutes);
router.use('/categories', categoryRoutes);
router.use('/brands', brandRoutes);
router.use('/products', productRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/reviews', reviewRoutes);
router.use('/coupons', couponRoutes);
router.use('/offers', offerRoutes);
router.use('/deals', dealRoutes);
router.use('/orders', orderRoutes);
router.use('/returns', returnRoutes);
router.use('/reports', reportRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;