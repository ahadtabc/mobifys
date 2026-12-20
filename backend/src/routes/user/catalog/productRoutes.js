// Product Routes: catalog listing, filters, details, and reviews

import express from 'express';
import {
  getCatalogFilters,
  getCatalogProductBySlugOrId,
  getCatalogProducts,
  postProductReview,
  streamCatalogEvents,
} from '../../../controllers/user/catalog/productController.js';

import { protectUser } from '../../../middlewares/authMiddleware.js';
import upload from '../../../middlewares/uploadMiddleware.js';
import { noStoreCacheControl } from '../../../middlewares/responseMiddleware.js';

const router = express.Router();

// --- Live Stock & Catalog Events (SSE) ---
router.get('/events', streamCatalogEvents);

// --- Get Products ---
router.get('/', noStoreCacheControl(), getCatalogProducts);
router.get('/filters', noStoreCacheControl(), getCatalogFilters);
router.get('/:idOrSlug', noStoreCacheControl(), getCatalogProductBySlugOrId);

// --- Create Review ---
router.post('/:idOrSlug/reviews', protectUser, upload.array('images', 5), postProductReview);

export default router;