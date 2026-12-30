import express from 'express';
import { protectAdmin } from '../../../middlewares/authMiddleware.js';
import {
  createOffer,
  deleteOffer,
  getOffers,
  toggleOfferStatus,
} from '../../../controllers/admin/marketing/offerController.js';

const router = express.Router();

router.use(protectAdmin);
router.get('/', getOffers);
router.post('/', createOffer);
router.patch('/:id/toggle', toggleOfferStatus);
router.delete('/:id', deleteOffer);

export default router;