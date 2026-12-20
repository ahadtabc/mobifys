// Admin Brand Routes: manage product brands, logos, and status toggles

import express from 'express';
import {
  createBrand,
  deleteBrand,
  getBrandById,
  getBrands,
  toggleBrandBlock,
  toggleBrandStatus,
  updateBrand,
} from '../../../controllers/admin/catalog/brandController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';
import upload from '../../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getBrands);
router.get('/:id', getBrandById);
router.post('/', upload.single('logo'), createBrand);
router.put('/:id', upload.single('logo'), updateBrand);
router.patch('/:id/toggle-status', toggleBrandStatus);
router.patch('/:id/toggle-block', toggleBrandBlock);
router.delete('/:id', deleteBrand);

export default router;
