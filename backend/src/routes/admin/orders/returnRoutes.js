// Admin Return Routes: protected endpoints for admin return management

import express from 'express';
import { adminOnly, protectAdmin } from '../../../middlewares/authMiddleware.js';
import {
  getAdminReturns,
  updateAdminReturnStatus,
} from '../../../controllers/admin/orders/returnController.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getAdminReturns);
router.patch('/:id', updateAdminReturnStatus);

export default router;
