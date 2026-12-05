import express from 'express';
import adminRoutes from './admin/index.js';
import userRoutes from './user/index.js';
import userProductRoutes from './user/catalog/productRoutes.js';

const router = express.Router();

// Health Check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Mobifys API is running',
  });
});

// Admin & User APIs
router.use('/admin', adminRoutes);
router.use('/user', userRoutes);

// Public Storefront Product Alias
router.use('/products', userProductRoutes);

export default router;
