import express from 'express';
import { getStorefrontCategories } from '../../../controllers/user/catalog/categoryController.js';

const router = express.Router();

router.get('/', getStorefrontCategories);

export default router;
