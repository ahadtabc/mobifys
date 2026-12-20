// Admin Inventory Routes: protected stock management endpoints

import express from 'express';
import { adminOnly, protectAdmin } from '../../../middlewares/authMiddleware.js';
import {
  getInventory,
  patchInventoryStock,
  patchInventoryVariant,
} from '../../../controllers/admin/catalog/inventoryController.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getInventory);
router.patch('/:productId/stock', patchInventoryStock);
router.patch('/:productId/variants/:variantId', patchInventoryVariant);

export default router;