// Wallet Routes: protected user wallet endpoint

import express from 'express';
import { protectUser } from '../../../middlewares/authMiddleware.js';
import { getMyWallet } from '../../../controllers/user/account/walletController.js';

const router = express.Router();

router.use(protectUser);
router.get('/', getMyWallet);

export default router;