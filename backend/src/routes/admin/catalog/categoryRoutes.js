// Admin Category Routes: manage product categories and status toggles

import express from 'express';
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryById,
  toggleCategoryBlock,
  toggleCategoryStatus,
  updateCategory,
} from '../../../controllers/admin/catalog/categoryController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';
import upload from '../../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

// --- Get ---
router.get('/', getCategories);
router.get('/:id', getCategoryById);

// --- Create ---
router.post('/', upload.single('image'), createCategory);

// --- Update ---
router.put('/:id', upload.single('image'), updateCategory);
router.patch('/:id/toggle-status', toggleCategoryStatus);
router.patch('/:id/toggle-block', toggleCategoryBlock);

// --- Delete ---
router.delete('/:id', deleteCategory);

export default router;