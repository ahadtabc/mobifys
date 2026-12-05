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

router.get('/', getAddresses);
router.get('/pincode/:pin', lookupPincode);
router.post('/', addAddress);
router.put('/:id', updateAddress);
router.delete('/:id', deleteAddress);

export default router;