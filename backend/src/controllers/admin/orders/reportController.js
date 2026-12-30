import asyncHandler from '../../../utils/asyncHandler.js';
import HTTP_STATUS from '../../../constants/httpStatus.js';
import {
  generateSalesReportExcel,
  generateSalesReportPdf,
  getAdminSalesReport,
} from '../../../services/orders/reportService.js';

export const getSalesReport = asyncHandler(async (req, res) => {
  const report = await getAdminSalesReport({
    range: req.query.range,
    startDate: req.query.startDate,
    endDate: req.query.endDate,
  });

  res.status(HTTP_STATUS.OK).json({
    success: true,
    ...report,
  });
});

export const downloadSalesReportPdf = asyncHandler(async (req, res) => {
  const report = await getAdminSalesReport({
    range: req.query.range,
    startDate: req.query.startDate,
    endDate: req.query.endDate,
  });
  const pdfBuffer = await generateSalesReportPdf(report);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="mobifys-sales-report-${report.range}.pdf"`
  );
  res.send(pdfBuffer);
});

export const downloadSalesReportExcel = asyncHandler(async (req, res) => {
  const report = await getAdminSalesReport({
    range: req.query.range,
    startDate: req.query.startDate,
    endDate: req.query.endDate,
  });
  const excelBuffer = await generateSalesReportExcel(report);

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="mobifys-sales-report-${report.range}.xlsx"`
  );
  res.send(excelBuffer);
});