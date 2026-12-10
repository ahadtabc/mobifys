// Product Routes: browse catalog, filters, details, and reviews

import express from 'express';
import {
  getCatalogFilters,
  getCatalogProductBySlugOrId,
  getCatalogProducts,
  postProductReview,
} from '../../controllers/user/productController.js';

import { protectUser } from '../../middlewares/authMiddleware.js';

const router = express.Router();

// --- Public Catalog ---
router.get('/', getCatalogProducts);
router.get('/filters', getCatalogFilters);
router.get('/:idOrSlug', getCatalogProductBySlugOrId);

// --- Reviews ---
router.post('/:idOrSlug/reviews', protectUser, postProductReview);

export default router;