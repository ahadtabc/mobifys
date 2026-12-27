import express from 'express';
import { protectAdmin } from '../../../middlewares/authMiddleware.js';
import {
  downloadSalesReportExcel,
  downloadSalesReportPdf,
  getSalesReport,
} from '../../../controllers/admin/orders/reportController.js';

const router = express.Router();

router.use(protectAdmin);
router.get('/', getSalesReport);
router.get('/pdf', downloadSalesReportPdf);
router.get('/excel', downloadSalesReportExcel);

export default router;