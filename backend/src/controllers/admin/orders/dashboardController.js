import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import { getAdminDashboardStats } from '../../../services/orders/dashboardService.js';

export const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await getAdminDashboardStats({ filter: req.query.filter });
  res.status(HTTP_STATUS.OK).json({ success: true, ...stats });
});