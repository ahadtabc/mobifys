import express from 'express';
import { getStorefrontCategories } from '../../controllers/user/categoryController.js';

const router = express.Router();

router.get('/', getStorefrontCategories);

export default router;
