
import express from 'express';

// Admin routes
import adminAuthRoutes from './admin/adminAuthRoutes.js';
import adminProfileRoutes from './admin/adminProfileRoutes.js';
import userManagementRoutes from './admin/userManagementRoutes.js';
import categoryRoutes from './admin/categoryRoutes.js';
import productRoutes from './admin/productRoutes.js';

// User routes
import userAuthRoutes from './user/authRoutes.js';
import userProfileRoutes from './user/profileRoutes.js';
import userAddressRoutes from './user/addressRoutes.js';
import userCategoryRoutes from './user/categoryRoutes.js';
import userProductRoutes from './user/productRoutes.js';
import userCartRoutes from './user/cartRoutes.js';
import userWishlistRoutes from './user/wishlistRoutes.js';

const router = express.Router();

// Health Check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Mobifys API is running',
  });
});

// Admin APIs
router.use('/admin/auth', adminAuthRoutes);
router.use('/admin/profile', adminProfileRoutes);
router.use('/admin/users', userManagementRoutes);
router.use('/admin/categories', categoryRoutes);
router.use('/admin/products', productRoutes);

// User & Storefront APIs
router.use('/user/auth', userAuthRoutes);
router.use('/user/profile', userProfileRoutes);
router.use('/user/addresses', userAddressRoutes);
router.use('/user/categories', userCategoryRoutes);
router.use('/user/cart', userCartRoutes);
router.use('/user/wishlist', userWishlistRoutes);

// Product APIs
router.use('/products', userProductRoutes);
router.use('/user/products', userProductRoutes);

export default router;
