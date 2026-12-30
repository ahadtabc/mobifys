// Wallet Routes: protected user wallet endpoints

import express from 'express';
import { protectUser } from '../../../middlewares/authMiddleware.js';
import {
  createRechargeOrder,
  getMyWallet,
  verifyRechargePayment,
} from '../../../controllers/user/account/walletController.js';

const router = express.Router();

router.use(protectUser);
router.get('/', getMyWallet);
router.post('/recharge/order', createRechargeOrder);
router.post('/recharge/verify', verifyRechargePayment);

export default router;