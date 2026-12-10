// Category Routes: public storefront product category listing

import express from 'express';
import { getStorefrontCategories } from '../../../controllers/user/catalog/categoryController.js';

const router = express.Router();

// --- Get Categories ---
router.get('/', getStorefrontCategories);

export default router;
