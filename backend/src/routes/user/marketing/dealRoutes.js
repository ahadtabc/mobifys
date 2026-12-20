// Deal Routes: public storefront promotional deals listing

import express from 'express';
import { getPublicDeals } from '../../../controllers/user/marketing/dealController.js';
import { noStoreCacheControl } from '../../../middlewares/responseMiddleware.js';

const router = express.Router();

// --- Get Deals ---
router.get('/', noStoreCacheControl(), getPublicDeals);

export default router;
