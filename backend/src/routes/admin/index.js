import express from 'express';
import adminAuthRoutes from './auth/adminAuthRoutes.js';
import adminProfileRoutes from './account/adminProfileRoutes.js';
import userManagementRoutes from './users/userManagementRoutes.js';
import categoryRoutes from './catalog/categoryRoutes.js';
import productRoutes from './catalog/productRoutes.js';
import couponRoutes from './marketing/couponRoutes.js';

const router = express.Router();

router.use('/auth', adminAuthRoutes);
router.use('/profile', adminProfileRoutes);
router.use('/users', userManagementRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/coupons', couponRoutes);

export default router;
