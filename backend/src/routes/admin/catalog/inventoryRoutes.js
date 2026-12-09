import express from 'express';
import {
  getInventory,
  patchInventoryStock,
} from '../../../controllers/admin/catalog/inventoryController.js';
import { adminOnly, protectAdmin } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getInventory);
router.patch('/stock', patchInventoryStock);

export default router;