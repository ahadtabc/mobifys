// Report Service: sales aggregation (daily, weekly, monthly, yearly, custom) + PDF & Excel export

import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import Order from '../../models/Order.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';

// Resolve start & end Date from range preset or custom dates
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

// Fetch orders & compute sales summary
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

// Generate PDF Buffer using PDFKit
export const generateSalesReportPdf = (report) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const fmtINR = (v) => `Rs. ${Number(v || 0).toLocaleString('en-IN')}`;
    const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN');

    doc.fontSize(18).font('Helvetica-Bold').text('Mobifys — Sales Report', { align: 'center' });
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#555555')
      .text(
        `Period: ${fmtDate(report.startDate)} to ${fmtDate(report.endDate)} (${report.range.toUpperCase()})`,
        { align: 'center' }
      );
    doc.moveDown(1);

    // Summary Section
    const s = report.summary;
    doc.fillColor('#111111').fontSize(12).font('Helvetica-Bold').text('Summary');
    doc.moveDown(0.4);
    doc.fontSize(10).font('Helvetica');
    doc.text(`Overall Sales Count: ${s.overallSalesCount}`);
    doc.text(`Total Order Amount: ${fmtINR(s.totalOrderAmount)}`);
    doc.text(`Total Catalog Discount: ${fmtINR(s.totalCatalogDiscount)}`);
    doc.text(`Total Coupon Deduction: ${fmtINR(s.totalCouponDeduction)}`);
    doc.text(`Overall Discount: ${fmtINR(s.totalDiscount)}`);
    doc.moveDown(1);

    // Orders List
    doc.fontSize(12).font('Helvetica-Bold').text('Orders Breakdown');
    doc.moveDown(0.5);

    if (report.orders.length === 0) {
      doc.fontSize(10).font('Helvetica').text('No sales found in this date range.');
    } else {
      report.orders.forEach((order, idx) => {
        const discount = Number(order.totalDiscount || 0);
        const coupon = Number(order.couponDiscount || 0);
        doc
          .fontSize(9.5)
          .font('Helvetica-Bold')
          .text(
            `${idx + 1}. ${order.orderNumber}  |  ${fmtDate(order.createdAt)}  |  ${order.paymentMethod} (${order.paymentStatus})`
          );
        doc
          .font('Helvetica')
          .fillColor('#444444')
          .text(
            `   Customer: ${order.user?.name || 'Guest'}  |  Discount: ${fmtINR(discount)}  |  Coupon: ${fmtINR(coupon)}  |  Total: ${fmtINR(order.finalTotal)}`
          );
        doc.fillColor('#111111').moveDown(0.4);
      });
    }

    doc.end();
  });

// Generate Excel Buffer using ExcelJS
export const generateSalesReportExcel = async (report) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Sales Report');

  sheet.addRow(['Mobifys Sales Report']);
  sheet.addRow([
    'Period',
    `${new Date(report.startDate).toLocaleDateString('en-IN')} - ${new Date(report.endDate).toLocaleDateString('en-IN')}`,
  ]);
  sheet.addRow(['Overall Sales Count', report.summary.overallSalesCount]);
  sheet.addRow(['Total Order Amount (INR)', report.summary.totalOrderAmount]);
  sheet.addRow(['Total Catalog Discount (INR)', report.summary.totalCatalogDiscount]);
  sheet.addRow(['Total Coupon Deduction (INR)', report.summary.totalCouponDeduction]);
  sheet.addRow(['Overall Discount (INR)', report.summary.totalDiscount]);
  sheet.addRow([]);

  const headerRow = sheet.addRow([
    'Order Number',
    'Date',
    'Customer',
    'Payment Method',
    'Payment Status',
    'Order Status',
    'Subtotal MRP',
    'Discount',
    'Coupon Deduction',
    'Final Total',
  ]);
  headerRow.font = { bold: true };

  report.orders.forEach((order) => {
    sheet.addRow([
      order.orderNumber,
      new Date(order.createdAt).toLocaleDateString('en-IN'),
      order.user?.name || 'Guest',
      order.paymentMethod,
      order.paymentStatus,
      order.status,
      Number(order.subtotalMrp || 0),
      Number(order.totalDiscount || 0),
      Number(order.couponDiscount || 0),
      Number(order.finalTotal || 0),
    ]);
  });

  sheet.columns.forEach((col) => {
    col.width = 18;
  });

  return workbook.xlsx.writeBuffer();
};