import express from 'express';
import {
  deleteReview,
  getReviews,
} from '../../../controllers/admin/catalog/reviewController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getReviews);
router.delete('/:productId/:reviewId', deleteReview);

export default router;
