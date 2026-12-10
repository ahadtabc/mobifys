// Address Routes: manage customer shipping addresses and pincodes

import express from 'express';
import {
  getAddresses,
  lookupPincode,
  addAddress,
  updateAddress,
  deleteAddress,
} from '../../../controllers/user/account/addressController.js';
import { protectUser } from '../../../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protectUser);

// --- Get & Lookup ---
router.get('/', getAddresses);
router.get('/pincode/:pin', lookupPincode);

// --- Create ---
router.post('/', addAddress);

// --- Update ---
router.put('/:id', updateAddress);

// --- Delete ---
router.delete('/:id', deleteAddress);

export default router;