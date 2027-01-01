// Report Service: sales aggregation (daily, weekly, monthly, yearly, custom).
// PDF & Excel rendering live in reportExportService.js.

import Order from '../../models/Order.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';

export {
  generateSalesReportExcel,
  generateSalesReportPdf,
} from './reportExportService.js';

/**
 * Resolve start & end Date from a preset range ('daily' | 'weekly' | 'monthly' | 'yearly' | 'custom').
 */
export const resolveReportDateRange = ({ range = 'daily', startDate = '', endDate = '' }) => {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  let start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const cleanRange = String(range || 'daily').toLowerCase();

  if (cleanRange === 'weekly') {
    start.setDate(start.getDate() - 6);
  } else if (cleanRange === 'monthly') {
    start.setDate(1);
  } else if (cleanRange === 'yearly') {
    start.setMonth(0, 1);
  } else if (cleanRange === 'custom') {
    if (!startDate || !endDate) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Both startDate and endDate are required for custom range'
      );
    }
    start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const customEnd = new Date(endDate);
    customEnd.setHours(23, 59, 59, 999);

    if (Number.isNaN(start.getTime()) || Number.isNaN(customEnd.getTime()) || customEnd < start) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid custom date range');
    }
    return { range: cleanRange, start, end: customEnd };
  }

  return { range: cleanRange, start, end };
};

/**
 * Fetch matching orders and compute the sales summary for the given date range.
 */
export const getAdminSalesReport = async ({ range = 'daily', startDate = '', endDate = '' }) => {
  const { range: resolvedRange, start, end } = resolveReportDateRange({
    range,
    startDate,
    endDate,
  });

  const orders = await Order.find({
    createdAt: { $gte: start, $lte: end },
    status: { $nin: ['Cancelled', 'Returned'] },
    paymentStatus: { $ne: 'Failed' },
  })
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  const summary = orders.reduce(
    (acc, order) => {
      const mrp = Number(order.subtotalMrp || 0);
      const catalogDiscount = Number(order.totalDiscount || 0);
      const couponDiscount = Number(order.couponDiscount || 0);
      const finalTotal = Number(order.finalTotal || 0);

      acc.overallSalesCount += 1;
      acc.totalMrpAmount += mrp;
      acc.totalCatalogDiscount += catalogDiscount;
      acc.totalCouponDeduction += couponDiscount;
      acc.totalDiscount += catalogDiscount + couponDiscount;
      acc.totalOrderAmount += finalTotal;
      return acc;
    },
    {
      overallSalesCount: 0,
      totalMrpAmount: 0,
      totalCatalogDiscount: 0,
      totalCouponDeduction: 0,
      totalDiscount: 0,
      totalOrderAmount: 0,
    }
  );

  return {
    range: resolvedRange,
    startDate: start,
    endDate: end,
    summary,
    orders,
  };
};
