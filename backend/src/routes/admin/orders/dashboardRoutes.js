import express from 'express';
import { protectAdmin } from '../../../middlewares/authMiddleware.js';
import { getDashboardStats } from '../../../controllers/admin/orders/dashboardController.js';

const router = express.Router();
router.use(protectAdmin);
router.get('/', getDashboardStats);

export default router;