// Main API Router: mount health, admin, user, and product routes

import express from 'express';
import adminRoutes from './admin/index.js';
import userRoutes from './user/index.js';
import userProductRoutes from './user/catalog/productRoutes.js';
import { SYSTEM_MESSAGES } from '../constants/messages.js';

const router = express.Router();

// --- Routes ---
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: SYSTEM_MESSAGES.API_RUNNING,
  });
});

router.use('/admin', adminRoutes);
router.use('/user', userRoutes);
router.use('/products', userProductRoutes);

export default router;
