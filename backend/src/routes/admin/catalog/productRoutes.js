import express from 'express';
import {
  createProduct,
  deleteProduct,
  getProductById,
  getProducts,
  toggleProductStatus,
  updateProduct,
} from '../../../controllers/admin/catalog/productController.js';
import { protectAdmin, adminOnly } from '../../../middlewares/authMiddleware.js';
import upload from '../../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.use(protectAdmin, adminOnly);

router.get('/', getProducts);
router.get('/:id', getProductById);
router.post('/', upload.array('images', 24), createProduct);
router.put('/:id', upload.array('images', 24), updateProduct);
router.patch('/:id/toggle-status', toggleProductStatus);
router.delete('/:id', deleteProduct);

export default router;