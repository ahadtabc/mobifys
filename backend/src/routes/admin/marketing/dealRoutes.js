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

router.get('/', getDeals);
router.post('/', createDeal);
router.put('/:id', updateDeal);
router.patch('/:id/toggle-status', toggleDealStatus);
router.delete('/:id', deleteDeal);

export default router;
