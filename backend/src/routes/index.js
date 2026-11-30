import express from 'express';
import adminAuthRoutes from './admin/adminAuthRoutes.js';
import adminProfileRoutes from './admin/adminProfileRoutes.js';
import userManagementRoutes from './admin/userManagementRoutes.js';
import categoryRoutes from './admin/categoryRoutes.js';
import productRoutes from './admin/productRoutes.js';
import userAuthRoutes from './user/authRoutes.js';
import userProfileRoutes from './user/profileRoutes.js';
import userAddressRoutes from './user/addressRoutes.js';
import userCategoryRoutes from './user/categoryRoutes.js';

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ success: true, message: 'Mobifys API is running' });
});

// Admin APIs
router.use('/admin/auth', adminAuthRoutes);
router.use('/admin/profile', adminProfileRoutes);
router.use('/admin/users', userManagementRoutes);
router.use('/admin/categories', categoryRoutes);
router.use('/admin/products', productRoutes);

// User APIs
router.use('/user/auth', userAuthRoutes);
router.use('/user/profile', userProfileRoutes);
router.use('/user/addresses', userAddressRoutes);
router.use('/user/categories', userCategoryRoutes);

export default router;