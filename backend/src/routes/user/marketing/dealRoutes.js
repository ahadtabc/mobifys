import express from 'express';
import { getPublicDeals } from '../../../controllers/user/marketing/dealController.js';

const router = express.Router();

router.get('/', getPublicDeals);

export default router;
