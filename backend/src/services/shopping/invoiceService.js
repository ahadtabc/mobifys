// Invoice Service: generate Swiss Minimalist PDF invoice with Mobifys branding

import PDFDocument from 'pdfkit';

const PAGE_LAYOUT = {
  pageLeft: 48,
  pageRight: 547,
  contentWidth: 547 - 48,
  colItemW: 235,
  colQtyX: 48 + 245,
  colQtyW: 42,
  colPriceX: 48 + 295,
  colPriceW: 95,
  colTotalX: 48 + 399,
  colTotalW: 547 - (48 + 399),
};

// --- Formatting Helpers ---
const formatInr = (value) =>
  `Rs. ${Number(value || 0).toLocaleString('en-IN')}`;

const formatDate = (dateValue) => {
  if (!dateValue) return '-';
  return new Date(dateValue).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

// --- PDF Section Block Renderers ---
const drawBrandLogo = (doc, x, y, size = 34) => {
  const s = size / 48;

  doc.save();
  // Floating beacon node
  doc.roundedRect(x + 21 * s, y + 5.5 * s, 6 * s, 4.2 * s, 2.1 * s).fill('#FF5722');
  // Shaded side ear domes
  doc.roundedRect(x + 6 * s, y + 21.5 * s, 5.5 * s, 11 * s, 2.75 * s).fill('#C2410C');
  doc.roundedRect(x + 36.5 * s, y + 21.5 * s, 5.5 * s, 11 * s, 2.75 * s).fill('#C2410C');
  // Soft squircle chassis
  const bodyGrad = doc
    .linearGradient(x + 10 * s, y + 13 * s, x + 38 * s, y + 41 * s)
    .stop(0, '#FF5722')
    .stop(1, '#EA580C');
  doc.roundedRect(x + 9.5 * s, y + 13.5 * s, 29 * s, 27 * s, 12 * s).fill(bodyGrad);
  // Pill visor + subtle optic trail + circular eyes
  doc.roundedRect(x + 14 * s, y + 21 * s, 20 * s, 12 * s, 6 * s).fill('#FFFFFF');
  doc.roundedRect(x + 19 * s, y + 24 * s, 10 * s, 6 * s, 3 * s).fill('#FFE4D8');
  doc.circle(x + 19.3 * s, y + 27 * s, 2.9 * s).fill('#FF5722');
  doc.circle(x + 28.7 * s, y + 27 * s, 2.9 * s).fill('#FF5722');
  doc.restore();
};

const drawInvoiceHeader = (doc, order, scopeLabel = 'INVOICE') => {
  const { pageLeft, pageRight, contentWidth } = PAGE_LAYOUT;
  drawBrandLogo(doc, pageLeft, 44, 34);

  doc
    .font('Helvetica-Bold')
    .fontSize(23)
    .fillColor('#111827')
    .text('mobifys', pageLeft + 44, 50, {
      characterSpacing: -0.7,
      continued: true,
    })
    .fillColor('#FF5722')
    .text('.', { characterSpacing: 0 });

  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#9CA3AF')
    .text(scopeLabel, pageLeft, 46, {
      width: contentWidth,
      align: 'right',
      characterSpacing: 1.5,
    });

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor('#111827')
    .text(order.orderNumber || '-', pageLeft, 61, {
      width: contentWidth,
      align: 'right',
    });

  doc
    .moveTo(pageLeft, 94)
    .lineTo(pageRight, 94)
    .lineWidth(0.75)
    .strokeColor('#E5E7EB')
    .stroke();
};

const drawInvoiceMetadata = (doc, order, { item = null } = {}) => {
  const { pageLeft, pageRight } = PAGE_LAYOUT;
  const startY = 114;

  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor('#111827')
    .text('Billed & Delivered To', pageLeft, startY);

  const addr = order.shippingAddress || {};
  const customerName = addr.recipientName || 'Customer';
  const streetLine = [addr.address, addr.street].filter(Boolean).join(', ');
  const cityPinLine = [addr.city, addr.state, addr.pin]
    .filter(Boolean)
    .join(', ');
  const phoneLine = addr.phone ? `Phone: ${addr.phone}` : '';

  let leftY = startY + 17;
  doc.font('Helvetica').fontSize(9.5).fillColor('#4B5563');
  doc.text(customerName, pageLeft, leftY, { width: 270 });
  leftY += doc.heightOfString(customerName, { width: 270 }) + 4;

  if (streetLine) {
    doc.text(streetLine, pageLeft, leftY, { width: 270 });
    leftY += doc.heightOfString(streetLine, { width: 270 }) + 3;
  }
  if (cityPinLine) {
    doc.text(cityPinLine, pageLeft, leftY, { width: 270 });
    leftY += doc.heightOfString(cityPinLine, { width: 270 }) + 4;
  }
  if (phoneLine) {
    doc.text(phoneLine, pageLeft, leftY, { width: 270 });
    leftY += doc.heightOfString(phoneLine, { width: 270 });
  }

  let rightY = startY;
  const metaLabelX = 345;
  const metaLabelW = 70;
  const metaValueX = 420;
  const metaValueW = pageRight - metaValueX;

  const isReturnedRefunded =
    order.status === 'Returned' && order.paymentStatus === 'Refunded';
  const orderStatusLabel = isReturnedRefunded
    ? 'Returned & Refunded'
    : order.status === 'Cancelled'
      ? 'Cancelled'
      : order.status === 'Returned'
        ? 'Returned'
        : '';

  const paymentLabel =
    order.paymentStatus && order.paymentStatus !== 'Pending'
      ? `${order.paymentMethod || 'COD'} (${order.paymentStatus})`
      : order.paymentMethod || 'COD';

  const metaRows = [
    ['Date', formatDate(order.createdAt)],
    ['Payment', paymentLabel],
    ...(orderStatusLabel ? [['Status', orderStatusLabel]] : []),
    ...(item
      ? [
          [
            'Variant',
            [item.selectedColor, item.selectedTier].filter(Boolean).join(' • ') ||
              'Standard',
          ],
        ]
      : []),
  ];

  for (const [label, val] of metaRows) {
    const isNoticeStatus =
      label === 'Status' &&
      (order.status === 'Cancelled' || order.status === 'Returned');
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#111827')
      .text(label, metaLabelX, rightY, { width: metaLabelW, align: 'left' });
    doc
      .font(isNoticeStatus ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(9.5)
      .fillColor(isNoticeStatus ? '#DC2626' : '#4B5563')
      .text(val, metaValueX, rightY, { width: metaValueW, align: 'right' });
    rightY += 17;
  }

  return Math.max(leftY, rightY) + 26;
};

const drawItemsTableHeader = (doc, topY) => {
  const {
    pageLeft,
    pageRight,
    colItemW,
    colQtyX,
    colQtyW,
    colPriceX,
    colPriceW,
    colTotalX,
    colTotalW,
  } = PAGE_LAYOUT;

  doc
    .moveTo(pageLeft, topY)
    .lineTo(pageRight, topY)
    .lineWidth(0.75)
    .strokeColor('#E5E7EB')
    .stroke();

  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor('#6B7280')
    .text('ITEM', pageLeft, topY + 8, {
      width: colItemW,
      characterSpacing: 0.5,
    })
    .text('QTY', colQtyX, topY + 8, {
      width: colQtyW,
      align: 'center',
      characterSpacing: 0.5,
    })
    .text('PRICE', colPriceX, topY + 8, {
      width: colPriceW,
      align: 'right',
      characterSpacing: 0.5,
    })
    .text('TOTAL', colTotalX, topY + 8, {
      width: colTotalW,
      align: 'right',
      characterSpacing: 0.5,
    });

  doc
    .moveTo(pageLeft, topY + 25)
    .lineTo(pageRight, topY + 25)
    .lineWidth(0.75)
    .strokeColor('#E5E7EB')
    .stroke();

  return topY + 35;
};

const drawInvoiceItemsTable = (doc, items, startY) => {
  const {
    pageLeft,
    pageRight,
    colItemW,
    colQtyX,
    colQtyW,
    colPriceX,
    colPriceW,
    colTotalX,
    colTotalW,
  } = PAGE_LAYOUT;

  let y = drawItemsTableHeader(doc, startY);

  for (const item of items || []) {
    const variantLine = [item.selectedColor, item.selectedTier]
      .filter(Boolean)
      .join('  •  ');
    const itemStatusTag =
      item.status && item.status !== 'Active' ? item.status : '';
    const skuLine = [
      item.sku ? `SKU: ${item.sku}` : '',
      itemStatusTag,
    ]
      .filter(Boolean)
      .join('  •  ');

    const nameHeight = doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .heightOfString(item.name || 'Item', { width: colItemW });
    const variantHeight = variantLine
      ? doc
          .font('Helvetica')
          .fontSize(8.5)
          .heightOfString(variantLine, { width: colItemW }) + 3
      : 0;
    const skuHeight = skuLine
      ? doc
          .font('Helvetica')
          .fontSize(8.5)
          .heightOfString(skuLine, { width: colItemW }) + 3
      : 0;
    const rowHeight = Math.max(24, nameHeight + variantHeight + skuHeight) + 14;

    const isCancelledOrReturned =
      item.status === 'Cancelled' || item.status === 'Returned';

    if (y + rowHeight > 700) {
      doc.addPage();
      y = drawItemsTableHeader(doc, 48);
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(isCancelledOrReturned ? '#9CA3AF' : '#111827')
      .text(item.name || 'Item', pageLeft, y, { width: colItemW });

    let subY = y + nameHeight + 3;
    if (variantLine) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#6B7280')
        .text(variantLine, pageLeft, subY, { width: colItemW });
      subY += variantHeight;
    }

    if (skuLine) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(isCancelledOrReturned ? '#DC2626' : '#6B7280')
        .text(skuLine, pageLeft, subY, { width: colItemW });
    }

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#374151')
      .text(String(item.quantity || 1), colQtyX, y, {
        width: colQtyW,
        align: 'center',
      })
      .text(formatInr(item.salePrice), colPriceX, y, {
        width: colPriceW,
        align: 'right',
      });

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(item.status === 'Cancelled' ? '#9CA3AF' : '#111827')
      .text(
        item.status === 'Cancelled' ? formatInr(0) : formatInr(item.lineTotal),
        colTotalX,
        y,
        { width: colTotalW, align: 'right' }
      );

    y += rowHeight;
    doc
      .moveTo(pageLeft, y - 5)
      .lineTo(pageRight, y - 5)
      .lineWidth(0.5)
      .strokeColor('#F3F4F6')
      .stroke();
  }

  return y;
};

const drawInvoiceTotals = (doc, order, startY) => {
  const { pageRight } = PAGE_LAYOUT;
  let y = startY + 14;
  if (y > 650) {
    doc.addPage();
    y = 56;
  }

  const summaryX = pageRight - 210;
  const labelW = 110;
  const valueW = 100;

  const summaryRows = [
    ['Subtotal (MRP)', formatInr(order.subtotalMrp)],
    ['Catalog Discount', `- ${formatInr(order.totalDiscount)}`],
  ];

  if ((order.couponDiscount || 0) > 0) {
    summaryRows.push([
      `Coupon (${order.coupon?.code || 'APPLIED'})`,
      `- ${formatInr(order.couponDiscount)}`,
    ]);
  }

  summaryRows.push([
    'Taxes (18% GST)',
    (order.taxAmount || 0) > 0 ? formatInr(order.taxAmount) : 'Included',
  ]);
  summaryRows.push([
    'Shipping',
    (order.shippingFee || 0) > 0 ? formatInr(order.shippingFee) : 'FREE',
  ]);

  for (const [label, value] of summaryRows) {
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#6B7280')
      .text(label, summaryX, y, { width: labelW })
      .text(value, summaryX + labelW, y, { width: valueW, align: 'right' });
    y += 17;
  }

  y += 4;
  doc
    .moveTo(summaryX, y)
    .lineTo(pageRight, y)
    .lineWidth(1)
    .strokeColor('#111827')
    .stroke();
  y += 11;

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor('#111827')
    .text('Total', summaryX, y, { width: labelW })
    .text(formatInr(order.finalTotal), summaryX + labelW, y, {
      width: valueW,
      align: 'right',
    });

  const statusNote =
    order.status === 'Returned' && order.paymentStatus === 'Refunded'
      ? 'This order has been returned and refunded.'
      : order.status === 'Returned'
        ? 'This order has been returned.'
        : order.status === 'Cancelled'
          ? 'This order has been cancelled.'
          : '';

  if (statusNote) {
    y += 22;
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#DC2626')
      .text(statusNote, summaryX, y, {
        width: labelW + valueW,
        align: 'right',
      });
  }
};

const drawInvoiceFooter = (doc) => {
  const { pageLeft, pageRight, contentWidth } = PAGE_LAYOUT;
  doc
    .moveTo(pageLeft, 750)
    .lineTo(pageRight, 750)
    .lineWidth(0.5)
    .strokeColor('#E5E7EB')
    .stroke();

  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#9CA3AF')
    .text(
      'Thank you for choosing mobifys',
      pageLeft,
      760,
      { align: 'center', width: contentWidth }
    );
};

const buildItemScopedInvoiceOrder = (order, targetItem) => {
  const qty = Math.max(1, Number(targetItem.quantity) || 1);
  const isCancelled = targetItem.status === 'Cancelled';
  const unitSale = Number(targetItem.salePrice) || 0;
  const unitMrp = Number(targetItem.regularPrice ?? unitSale) || unitSale;
  const subtotalMrp = unitMrp * qty;
  const lineSale = isCancelled
    ? 0
    : Number(targetItem.lineTotal) || unitSale * qty;
  const totalDiscount = isCancelled ? 0 : Math.max(0, subtotalMrp - lineSale);

  const nonCancelledOrderSale = (order.items || [])
    .filter((entry) => entry.status !== 'Cancelled')
    .reduce((sum, entry) => sum + (Number(entry.lineTotal) || 0), 0);

  const proportionalCoupon =
    !isCancelled && (order.couponDiscount || 0) > 0 && nonCancelledOrderSale > 0
      ? Math.round(
          Number(order.couponDiscount) * (lineSale / nonCancelledOrderSale)
        )
      : 0;

  const finalTotal = isCancelled
    ? 0
    : Math.max(0, lineSale - proportionalCoupon);

  return {
    ...order,
    items: [targetItem],
    subtotalMrp,
    totalDiscount,
    couponDiscount: proportionalCoupon,
    taxAmount: 0,
    shippingFee: 0,
    finalTotal,
  };
};

// --- Public Entry Point ---
export const generateOrderInvoicePdf = async (order, { item = null } = {}) => {
  const scopedOrder = item ? buildItemScopedInvoiceOrder(order, item) : order;
  const headerLabel = item ? 'ITEM INVOICE' : 'INVOICE';

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawInvoiceHeader(doc, scopedOrder, headerLabel);
    const tableStartY = drawInvoiceMetadata(doc, scopedOrder, { item });
    const afterTableY = drawInvoiceItemsTable(doc, scopedOrder.items, tableStartY);
    drawInvoiceTotals(doc, scopedOrder, afterTableY);
    drawInvoiceFooter(doc);

    doc.end();
  });
};
