// Report Service: sales aggregation (daily, weekly, monthly, yearly, custom) + Mobifys-branded PDF & Excel export

import zlib from 'zlib';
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

// --- Branded Logo Helpers ---
const drawBrandLogo = (doc, x, y, size = 34) => {
  const s = size / 48;

  doc.save();
  doc.roundedRect(x + 21 * s, y + 5.5 * s, 6 * s, 4.2 * s, 2.1 * s).fill('#FF5722');
  doc.roundedRect(x + 6 * s, y + 21.5 * s, 5.5 * s, 11 * s, 2.75 * s).fill('#C2410C');
  doc.roundedRect(x + 36.5 * s, y + 21.5 * s, 5.5 * s, 11 * s, 2.75 * s).fill('#C2410C');

  const bodyGrad = doc
    .linearGradient(x + 10 * s, y + 13 * s, x + 38 * s, y + 41 * s)
    .stop(0, '#FF5722')
    .stop(1, '#EA580C');
  doc.roundedRect(x + 9.5 * s, y + 13.5 * s, 29 * s, 27 * s, 12 * s).fill(bodyGrad);

  doc.roundedRect(x + 14 * s, y + 21 * s, 20 * s, 12 * s, 6 * s).fill('#FFFFFF');
  doc.roundedRect(x + 19 * s, y + 24 * s, 10 * s, 6 * s, 3 * s).fill('#FFE4D8');
  doc.circle(x + 19.3 * s, y + 27 * s, 2.9 * s).fill('#FF5722');
  doc.circle(x + 28.7 * s, y + 27 * s, 2.9 * s).fill('#FF5722');
  doc.restore();
};

// Minimal pure-Node RGBA PNG generator for the Mobifys Squircle Pod logo (used in Excel)
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
};

const pngChunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
};

const buildMobifysLogoPng = (size = 64) => {
  const scale = size / 48;
  const raw = Buffer.alloc(size * (1 + size * 4));

  const inRoundedRect = (px, py, rx, ry, rw, rh, rad) => {
    if (px < rx || px > rx + rw || py < ry || py > ry + rh) return false;
    const cx = Math.max(rx + rad, Math.min(px, rx + rw - rad));
    const cy = Math.max(ry + rad, Math.min(py, ry + rh - rad));
    return (px - cx) ** 2 + (py - cy) ** 2 <= rad ** 2;
  };

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x += 1) {
      const px = (x + 0.5) / scale;
      const py = (y + 0.5) / scale;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (inRoundedRect(px, py, 21, 5.5, 6, 4.2, 2.1)) {
        [r, g, b, a] = [255, 87, 34, 255];
      } else if (
        inRoundedRect(px, py, 6, 21.5, 5.5, 11, 2.75) ||
        inRoundedRect(px, py, 36.5, 21.5, 5.5, 11, 2.75)
      ) {
        [r, g, b, a] = [194, 65, 12, 255];
      } else if (inRoundedRect(px, py, 9.5, 13.5, 29, 27, 12)) {
        [r, g, b, a] = [255, 87, 34, 255];
        if (inRoundedRect(px, py, 14, 21, 20, 12, 6)) {
          [r, g, b, a] = [255, 255, 255, 255];
          const dLeft = (px - 19.3) ** 2 + (py - 27) ** 2;
          const dRight = (px - 28.7) ** 2 + (py - 27) ** 2;
          if (dLeft <= 2.9 ** 2 || dRight <= 2.9 ** 2) {
            [r, g, b, a] = [255, 87, 34, 255];
          }
        }
      }

      const off = rowStart + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
};

// Generate Branded PDF Buffer using PDFKit
export const generateSalesReportPdf = (report) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 44, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = 44;
    const right = 551;
    const width = right - left;

    const fmtINR = (v) => `Rs. ${Number(v || 0).toLocaleString('en-IN')}`;
    const fmtDate = (d) =>
      new Date(d).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

    // --- Branded Header ---
    drawBrandLogo(doc, left, 40, 34);

    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor('#111827')
      .text('mobifys', left + 44, 44, { characterSpacing: -0.6, continued: true })
      .fillColor('#FF5722')
      .text('.', { characterSpacing: 0 });

    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#6B7280')
      .text('Robotics & Smart Hardware Store', left + 44, 68);

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#FF5722')
      .text('SALES REPORT', left, 44, {
        width,
        align: 'right',
        characterSpacing: 1.4,
      });

    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#111827')
      .text(
        `${fmtDate(report.startDate)} – ${fmtDate(report.endDate)}`,
        left,
        58,
        { width, align: 'right' }
      );

    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#6B7280')
      .text(`Preset: ${String(report.range || 'daily').toUpperCase()}`, left, 72, {
        width,
        align: 'right',
      });

    doc.moveTo(left, 90).lineTo(right, 90).lineWidth(1.2).strokeColor('#FF5722').stroke();

    // --- KPI Summary Cards (4 Equal Cards) ---
    const s = report.summary;
    const cards = [
      { label: 'TOTAL ORDERS', value: String(s.overallSalesCount || 0) },
      { label: 'TOTAL REVENUE', value: fmtINR(s.totalOrderAmount) },
      { label: 'CATALOG DISCOUNT', value: fmtINR(s.totalCatalogDiscount) },
      { label: 'COUPON DEDUCTION', value: fmtINR(s.totalCouponDeduction) },
    ];

    const cardGap = 10;
    const cardW = (width - cardGap * 3) / 4;
    const cardY = 104;
    const cardH = 54;

    cards.forEach((card, i) => {
      const cx = left + i * (cardW + cardGap);
      doc
        .roundedRect(cx, cardY, cardW, cardH, 8)
        .fillAndStroke('#F9FAFB', '#E5E7EB');
      doc.rect(cx, cardY, cardW, 3).fill('#FF5722');
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor('#6B7280')
        .text(card.label, cx + 10, cardY + 12, { width: cardW - 20 });
      doc
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor('#111827')
        .text(card.value, cx + 10, cardY + 27, { width: cardW - 20 });
    });

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#4B5563')
      .text(
        `Overall Discount (Catalog + Coupon): ${fmtINR(s.totalDiscount)}   |   Gross MRP: ${fmtINR(s.totalMrpAmount)}`,
        left,
        cardY + cardH + 10
      );

    // --- Orders Breakdown Table ---
    let y = cardY + cardH + 34;

    const drawTableHeader = (topY) => {
      doc.roundedRect(left, topY, width, 24, 6).fill('#FFF7ED');
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#EA580C');
      doc.text('ORDER ID', left + 8, topY + 7, { width: 105 });
      doc.text('DATE', left + 116, topY + 7, { width: 65 });
      doc.text('CUSTOMER', left + 184, topY + 7, { width: 105 });
      doc.text('PAYMENT', left + 292, topY + 7, { width: 85 });
      doc.text('DISCOUNT', left + 380, topY + 7, { width: 58, align: 'right' });
      doc.text('TOTAL', left + 442, topY + 7, { width: 58, align: 'right' });
      return topY + 28;
    };

    doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827').text('Orders Breakdown', left, y);
    y += 18;

    if (report.orders.length === 0) {
      doc
        .roundedRect(left, y, width, 36, 8)
        .fillAndStroke('#F9FAFB', '#E5E7EB');
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#6B7280')
        .text('No sales found in this date range.', left, y + 12, {
          width,
          align: 'center',
        });
    } else {
      y = drawTableHeader(y);

      report.orders.forEach((order, idx) => {
        if (y > 745) {
          doc.addPage();
          y = drawTableHeader(44);
        }

        if (idx % 2 === 1) {
          doc.rect(left, y - 2, width, 22).fill('#FAFAFA');
        }

        const totalDisc = Number(order.totalDiscount || 0) + Number(order.couponDiscount || 0);
        const customerName = order.shippingAddress?.recipientName || order.user?.name || 'Guest';

        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#111827');
        doc.text(order.orderNumber || '-', left + 8, y + 4, { width: 105, ellipsis: true });

        doc.font('Helvetica').fontSize(8.5).fillColor('#4B5563');
        doc.text(fmtDate(order.createdAt), left + 116, y + 4, { width: 65 });
        doc.text(customerName, left + 184, y + 4, { width: 105, ellipsis: true });
        doc.text(`${order.paymentMethod || 'COD'} (${order.paymentStatus || 'Pending'})`, left + 292, y + 4, {
          width: 85,
          ellipsis: true,
        });
        doc.text(fmtINR(totalDisc), left + 380, y + 4, { width: 58, align: 'right' });

        doc.font('Helvetica-Bold').fillColor('#111827');
        doc.text(fmtINR(order.finalTotal), left + 442, y + 4, { width: 58, align: 'right' });

        doc
          .moveTo(left, y + 20)
          .lineTo(right, y + 20)
          .lineWidth(0.5)
          .strokeColor('#F1F5F9')
          .stroke();

        y += 22;
      });
    }

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#9CA3AF')
      .text('Generated by Mobifys Admin Console • mobifys.store', left, 785, {
        width,
        align: 'center',
      });

    doc.end();
  });

// Generate Branded Excel Buffer using ExcelJS
export const generateSalesReportExcel = async (report) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Mobifys Admin Console';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Sales Report', {
    views: [{ showGridLines: true }],
  });

  // Embed Mobifys Squircle Pod Logo
  const logoBuffer = buildMobifysLogoPng(64);
  const logoId = workbook.addImage({
    buffer: logoBuffer,
    extension: 'png',
  });

  // Branded Header Banner (Rows 1–2)
  sheet.mergeCells('B1:J1');
  sheet.mergeCells('B2:J2');
  sheet.getRow(1).height = 28;
  sheet.getRow(2).height = 20;

  sheet.addImage(logoId, {
    tl: { col: 0.18, row: 0.15 },
    ext: { width: 42, height: 42 },
  });

  const titleCell = sheet.getCell('B1');
  titleCell.value = 'mobifys. — Sales Report';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF5722' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };

  const periodCell = sheet.getCell('B2');
  periodCell.value = `Period: ${new Date(report.startDate).toLocaleDateString('en-IN')} to ${new Date(
    report.endDate
  ).toLocaleDateString('en-IN')} (${String(report.range || 'daily').toUpperCase()})`;
  periodCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFF7ED' } };
  periodCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEA580C' } };
  periodCell.alignment = { vertical: 'middle', horizontal: 'left' };

  ['A1', 'A2'].forEach((ref) => {
    const c = sheet.getCell(ref);
    c.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: ref === 'A1' ? 'FFFF5722' : 'FFEA580C' },
    };
  });

  sheet.addRow([]);

  // Summary KPI Block
  const summaryRows = [
    ['Overall Sales Count', report.summary.overallSalesCount, false],
    ['Total Order Amount (INR)', report.summary.totalOrderAmount, true],
    ['Total Catalog Discount (INR)', report.summary.totalCatalogDiscount, true],
    ['Total Coupon Deduction (INR)', report.summary.totalCouponDeduction, true],
    ['Overall Discount (INR)', report.summary.totalDiscount, true],
  ];

  summaryRows.forEach(([label, val, isCurrency]) => {
    const row = sheet.addRow([label, val]);
    row.height = 20;
    row.getCell(1).font = { bold: true, color: { argb: 'FF374151' } };
    row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
    row.getCell(2).font = { bold: true, color: { argb: 'FF111827' } };
    row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
    if (isCurrency) {
      row.getCell(2).numFmt = '₹#,##0';
    }
    [1, 2].forEach((colIdx) => {
      row.getCell(colIdx).border = {
        top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      };
    });
  });

  sheet.addRow([]);

  // Orders Table Header
  const headerRow = sheet.addRow([
    'Order Number',
    'Date',
    'Customer',
    'Payment Method',
    'Payment Status',
    'Order Status',
    'Subtotal MRP',
    'Catalog Discount',
    'Coupon Deduction',
    'Final Total',
  ]);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10.5, color: { argb: 'FFEA580C' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFFED7AA' } },
      bottom: { style: 'medium', color: { argb: 'FFFF5722' } },
    };
  });

  report.orders.forEach((order, idx) => {
    const row = sheet.addRow([
      order.orderNumber,
      new Date(order.createdAt).toLocaleDateString('en-IN'),
      order.shippingAddress?.recipientName || order.user?.name || 'Guest',
      order.paymentMethod,
      order.paymentStatus,
      order.status,
      Number(order.subtotalMrp || 0),
      Number(order.totalDiscount || 0),
      Number(order.couponDiscount || 0),
      Number(order.finalTotal || 0),
    ]);
    row.height = 20;
    const bg = idx % 2 === 1 ? 'FFFAFAFA' : 'FFFFFFFF';
    row.eachCell((cell, colNumber) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFF1F5F9' } },
      };
      if (colNumber >= 7) {
        cell.numFmt = '₹#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
      if (colNumber === 10) {
        cell.font = { bold: true, color: { argb: 'FF111827' } };
      }
    });
  });

  const colWidths = [22, 14, 22, 16, 16, 16, 16, 17, 17, 16];
  sheet.columns.forEach((col, i) => {
    col.width = colWidths[i] || 18;
  });

  return workbook.xlsx.writeBuffer();
};
