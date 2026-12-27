// Main API Router: mount health, admin, user, and product routes

import express from 'express';
import mongoose from 'mongoose';
import adminRoutes from './admin/index.js';
import userRoutes from './user/index.js';
import userProductRoutes from './user/catalog/productRoutes.js';
import { SYSTEM_MESSAGES } from '../constants/messages.js';
import reportRoutes from './orders/reportRoutes.js';
import dashboardRoutes from './orders/dashboardRoutes.js';

const router = express.Router();

// --- Routes ---
router.get('/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    message: dbConnected
      ? SYSTEM_MESSAGES.API_RUNNING
      : 'Database unavailable',
    db: dbConnected ? 'connected' : 'disconnected',
  });
});

router.use('/admin', adminRoutes);
router.use('/user', userRoutes);
router.use('/products', userProductRoutes);
router.use('/reports', reportRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
