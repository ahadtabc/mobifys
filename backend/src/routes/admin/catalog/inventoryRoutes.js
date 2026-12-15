// Admin Inventory Routes: protected stock management endpoints

import express from 'express';
import { adminOnly, protectAdmin } from '../../../middlewares/authMiddleware.js';
import {
  getInventory,
  patchInventoryStock,
} from '../../../controllers/admin/catalog/inventoryController.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getInventory);
router.patch('/:productId/stock', patchInventoryStock);

export default router;