
import express from 'express';

// Authentication
import authRoutes from './auth/authRoutes.js';

// Account
import profileRoutes from './account/profileRoutes.js';
import addressRoutes from './account/addressRoutes.js';

// Catalog
import categoryRoutes from './catalog/categoryRoutes.js';
import productRoutes from './catalog/productRoutes.js';

// Shopping
import cartRoutes from './shopping/cartRoutes.js';
import wishlistRoutes from './shopping/wishlistRoutes.js';
import couponRoutes from './shopping/couponRoutes.js';
import orderRoutes from './shopping/orderRoutes.js';

// Marketing
import dealRoutes from './marketing/dealRoutes.js';

const router = express.Router();

// Health Check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Mobifys API is running',
  });
});

// Authentication Routes
router.use('/auth', authRoutes);

// Account Routes
router.use('/profile', profileRoutes);
router.use('/addresses', addressRoutes);

// Catalog Routes
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);

// Shopping Routes
router.use('/cart', cartRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/coupons', couponRoutes);
router.use('/orders', orderRoutes);

// Marketing Routes
router.use('/deals', dealRoutes);

export default router;
