// Deal Routes: public storefront promotional deals listing

import express from 'express';
import { getPublicDeals } from '../../../controllers/user/marketing/dealController.js';

const router = express.Router();

// --- Get Deals ---
router.get('/', getPublicDeals);

export default router;
