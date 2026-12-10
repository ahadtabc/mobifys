// Admin Deal Routes: manage promotional deals CRUD and status

import express from 'express';
import {
  createDeal,
  deleteDeal,
  getDeals,
  toggleDealStatus,
  updateDeal,
} from '../../../controllers/admin/marketing/dealController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

// --- Get Deals ---
router.get('/', getDeals);

// --- Create ---
router.post('/', createDeal);

// --- Update ---
router.put('/:id', updateDeal);
router.patch('/:id/toggle-status', toggleDealStatus);

// --- Delete ---
router.delete('/:id', deleteDeal);

export default router;
