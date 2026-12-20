// Category Routes: public storefront product category listing

import express from 'express';
import { getStorefrontCategories } from '../../../controllers/user/catalog/categoryController.js';
import { noStoreCacheControl } from '../../../middlewares/responseMiddleware.js';

const router = express.Router();

// --- Get Categories ---
router.get('/', noStoreCacheControl(), getStorefrontCategories);

export default router;
