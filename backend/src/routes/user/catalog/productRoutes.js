// Product Routes: catalog listing, filters, details, and reviews

import express from 'express';
import {
  getCatalogFilters,
  getCatalogProductBySlugOrId,
  getCatalogProducts,
  postProductReview,
} from '../../../controllers/user/catalog/productController.js';

import { protectUser } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

// --- Get Products ---
router.get('/', getCatalogProducts);
router.get('/filters', getCatalogFilters);
router.get('/:idOrSlug', getCatalogProductBySlugOrId);

// --- Create Review ---
router.post('/:idOrSlug/reviews', protectUser, postProductReview);

export default router;