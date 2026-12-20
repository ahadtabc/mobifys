// Order Timeline Variants & Status State Engine: 20 modern animated timeless timeline presets

import { formatDate, formatDateTime, formatINR } from '@/utils/formatters';

import { ORDER_TIMELINE_CATEGORIES, ORDER_TIMELINE_VARIANTS } from './orderTimelineVariantsData';

export { ORDER_TIMELINE_CATEGORIES, ORDER_TIMELINE_VARIANTS };

export const getTimelineVariantConfig = (variantIdOrNumber) => {
  if (typeof variantIdOrNumber === 'number') {
    return (
      ORDER_TIMELINE_VARIANTS.find((v) => v.number === variantIdOrNumber) ||
      ORDER_TIMELINE_VARIANTS[0]
    );
  }
  return (
    ORDER_TIMELINE_VARIANTS.find(
      (v) =>
        v.id === variantIdOrNumber || String(v.number) === String(variantIdOrNumber)
    ) || ORDER_TIMELINE_VARIANTS[0]
  );
};

// Normalize legacy & current statuses from Order.js (`Pending`, `Placed`, `Confirmed`, etc.)
export const normalizeOrderStatus = (rawStatus) => {
  const clean = String(rawStatus || 'Pending')
    .trim()
    .toLowerCase();

  if (clean === 'placed' || clean === 'confirmed' || clean === 'pending') return 'Pending';
  if (clean === 'packed') return 'Packed';
  if (clean === 'shipped') return 'Shipped';
  if (clean === 'out for delivery') return 'Out for Delivery';
  if (clean === 'delivered') return 'Delivered';
  if (clean === 'cancelled') return 'Cancelled';
  if (clean === 'returned') return 'Returned';
  return 'Pending';
};

export const USER_CANCELLABLE_STATUSES = new Set(['Pending', 'Packed', 'Shipped']);

export const canUserCancelOrder = (order) => {
  if (!order) return false;
  const normalizedStatus = normalizeOrderStatus(order.status);
  if (!USER_CANCELLABLE_STATUSES.has(normalizedStatus)) return false;
  const activeItems = (order.items || []).filter(
    (item) => String(item?.status || 'Active').trim().toLowerCase() === 'active'
  );
  if (activeItems.length === 0) return false;
  return !activeItems.some(
    (item) =>
      item?.fulfillmentStatus &&
      !USER_CANCELLABLE_STATUSES.has(normalizeOrderStatus(item.fulfillmentStatus))
  );
};

export const canUserCancelItem = (order, item) => {
  if (!order || !item) return false;
  const isItemActive =
    String(item?.status || 'Active').trim().toLowerCase() === 'active';
  if (!isItemActive) return false;
  const effectiveStatus = normalizeOrderStatus(item?.fulfillmentStatus || order.status);
  return USER_CANCELLABLE_STATUSES.has(effectiveStatus);
};

const addEstimatedDays = (baseDate, days) => {
  if (!baseDate) return '';
  const dt = new Date(baseDate);
  if (Number.isNaN(dt.getTime())) return '';
  dt.setDate(dt.getDate() + days);
  return formatDate(dt);
};

/**
 * Deterministic timeline state engine for a single ordered product (`item`) inside an `order`.
 */
export const buildOrderTimelineModel = (order = {}, item = {}) => {
  const orderStatus = normalizeOrderStatus(item?.fulfillmentStatus || order.status);
  const cleanItemStatus = String(item?.status || 'Active').trim();
  const itemStatusLower = cleanItemStatus.toLowerCase();
  const isItemCancelled = itemStatusLower === 'cancelled';
  const isOrderCancelled = orderStatus === 'Cancelled';
  const isItemReturnFlow = [
    'return requested',
    'return approved',
    'return rejected',
    'returned',
  ].includes(itemStatusLower);
  const isReturned = orderStatus === 'Returned' || isItemReturnFlow;

  const placedShort = formatDate(order.createdAt, 'Order placed');
  const placedFull = formatDateTime(order.createdAt, 'Recently placed');
  const estShipDate = addEstimatedDays(order.createdAt, 1);
  const estDeliveryDate = addEstimatedDays(order.createdAt, 4);

  // 1. Cancelled Branch (Item-level OR Full-Order cancellation)
  if (isItemCancelled || isOrderCancelled) {
    const cancelReason =
      (isItemCancelled && !isOrderCancelled
        ? item.cancellationReason
        : order.cancellationReason || item.cancellationReason) ||
      'Cancelled upon request';
    const cancelledAt =
      (isItemCancelled && !isOrderCancelled
        ? item.cancelledAt || order.cancelledAt
        : order.cancelledAt || item.cancelledAt) || order.updatedAt;
    const cancelTitle =
      isItemCancelled && !isOrderCancelled ? 'Item Cancelled' : 'Order Cancelled';

    return {
      effectiveStatus: 'Cancelled',
      isItemCancelled,
      isOrderCancelled,
      tone: 'cancelled',
      badgeLabel: cancelTitle,
      headline: cancelTitle,
      subline: cancelReason,
      timestampText: cancelledAt ? `Cancelled on ${formatDateTime(cancelledAt)}` : 'Cancelled',
      progressPct: 100,
      reasonNote: cancelReason,
      steps: [
        {
          key: 'confirmed',
          code: 'CONF',
          label: 'Order Confirmed',
          shortLabel: 'Confirmed',
          detail: 'Order received & verified',
          timestamp: placedShort,
          fullTimestamp: placedFull,
          state: 'done',
        },
        {
          key: 'cancelled',
          code: 'CANC',
          label: cancelTitle,
          shortLabel: 'Cancelled',
          detail: cancelReason,
          timestamp: cancelledAt ? formatDate(cancelledAt, 'Cancelled') : 'Cancelled',
          fullTimestamp: cancelledAt ? formatDateTime(cancelledAt) : 'Cancelled',
          state: 'cancelled',
        },
      ],
      productMeta: {
        name: item?.name || 'Ordered Hardware',
        qty: item?.quantity || 1,
        unitPrice: formatINR(item?.salePrice || 0),
        lineTotal: formatINR(item?.lineTotal || 0),
        variantLabel: [item?.selectedColor, item?.selectedTier].filter(Boolean).join(' • '),
      },
    };
  }

  // 2. Returned Branch (1. Request Review -> 2. Pickup & Check -> 3. Wallet Credit)
  if (isReturned) {
    const orderRetStatus = String(order.returnStatus || '').trim().toLowerCase();
    const isRequested =
      itemStatusLower === 'return requested' ||
      (!isItemReturnFlow && orderRetStatus === 'requested');
    const isApproved =
      itemStatusLower === 'return approved' ||
      (!isItemReturnFlow && orderRetStatus === 'approved');
    const isRejected =
      itemStatusLower === 'return rejected' ||
      (!isItemReturnFlow && orderRetStatus === 'rejected');
    const isCompleted = !isRequested && !isApproved && !isRejected;

    const returnReason =
      item?.returnReason ||
      order.returnReason ||
      (isRejected ? item?.returnAdminNote || order.returnAdminNote : '') ||
      'Return request submitted';
    const requestedAt =
      item?.returnRequestedAt || order.returnRequestedAt || order.updatedAt;
    const reviewedAt =
      item?.returnReviewedAt || order.returnReviewedAt || '';
    const returnedAt =
      item?.returnedAt ||
      order.returnedAt ||
      reviewedAt ||
      requestedAt ||
      order.updatedAt;

    const returnHeadline = isRequested
      ? 'Request Review'
      : isApproved
        ? 'Pickup & Check'
        : isRejected
          ? 'Return Declined'
          : 'Wallet Credit Completed';

    const returnSubline = isRequested
      ? `Under review • ${returnReason}`
      : isApproved
        ? 'Pickup approved • Hardware inspection & wallet refund next'
        : isRejected
          ? item?.returnAdminNote || order.returnAdminNote || 'Return request declined'
          : order.refundCredited && order.refundAmount > 0
            ? 'Refund credited to your Mobifys Wallet'
            : returnReason;

    const returnBadgeLabel = isRequested
      ? 'Return Requested'
      : isApproved
        ? 'Pickup & Check'
        : isRejected
          ? 'Return Declined'
          : 'Returned';

    const steps = isRejected
      ? [
          {
            key: 'review',
            code: '01',
            label: 'Request Review',
            shortLabel: 'Request Review',
            detail: returnReason,
            timestamp: requestedAt ? formatDate(requestedAt, 'Requested') : 'Requested',
            fullTimestamp: requestedAt ? formatDateTime(requestedAt) : 'Requested',
            state: 'done',
          },
          {
            key: 'rejected',
            code: 'DECL',
            label: 'Return Declined',
            shortLabel: 'Declined',
            detail: returnSubline,
            timestamp: reviewedAt ? formatDate(reviewedAt, 'Declined') : 'Declined',
            fullTimestamp: reviewedAt ? formatDateTime(reviewedAt) : 'Declined',
            state: 'cancelled',
          },
        ]
      : [
          {
            key: 'review',
            code: '01',
            label: '1. Request Review',
            shortLabel: 'Request Review',
            detail: isRequested ? returnReason : 'Return request approved',
            timestamp: requestedAt ? formatDate(requestedAt, 'Requested') : 'Requested',
            fullTimestamp: requestedAt ? formatDateTime(requestedAt) : 'Requested',
            state: isRequested ? 'active' : 'done',
          },
          {
            key: 'pickup',
            code: '02',
            label: '2. Pickup & Check',
            shortLabel: 'Pickup & Check',
            detail: isApproved
              ? 'Doorstep pickup & quality inspection'
              : isCompleted
                ? 'Picked up & verified'
                : 'Scheduled after approval',
            timestamp:
              isApproved || isCompleted
                ? reviewedAt
                  ? formatDate(reviewedAt, isCompleted ? 'Checked' : 'Approved')
                  : isCompleted
                    ? 'Checked'
                    : 'In Progress'
                : 'Pending review',
            fullTimestamp: reviewedAt ? formatDateTime(reviewedAt) : 'Pending inspection',
            state: isApproved ? 'active' : isCompleted ? 'done' : 'upcoming',
          },
          {
            key: 'wallet',
            code: '03',
            label: '3. Wallet Credit',
            shortLabel: 'Wallet Credit',
            detail: isCompleted
              ? 'Credited to Mobifys Wallet'
              : 'Refund credited after inspection',
            timestamp: isCompleted
              ? returnedAt
                ? formatDate(returnedAt, 'Credited')
                : 'Credited'
              : 'After check',
            fullTimestamp:
              isCompleted && returnedAt ? formatDateTime(returnedAt) : 'Pending completion',
            state: isCompleted ? 'returned' : 'upcoming',
          },
        ];

    return {
      effectiveStatus: returnBadgeLabel,
      isItemCancelled: false,
      isOrderCancelled: false,
      tone: isRejected ? 'cancelled' : 'returned',
      badgeLabel: returnBadgeLabel,
      headline: returnHeadline,
      subline: returnSubline,
      timestampText: returnedAt
        ? `${returnBadgeLabel} • ${formatDateTime(returnedAt)}`
        : returnBadgeLabel,
      progressPct: isRequested ? 20 : isApproved ? 60 : 100,
      reasonNote: returnReason,
      steps,
      productMeta: {
        name: item?.name || 'Ordered Hardware',
        qty: item?.quantity || 1,
        unitPrice: formatINR(item?.salePrice || 0),
        lineTotal: formatINR(item?.lineTotal || 0),
        variantLabel: [item?.selectedColor, item?.selectedTier].filter(Boolean).join(' • '),
      },
    };
  }

  // 3. Forward Fulfillment Pipeline (Pending -> Packed -> Shipped -> Out for Delivery -> Delivered)
  const stageIndexMap = {
    Pending: 0,
    Packed: 1,
    Shipped: 2,
    'Out for Delivery': 3,
    Delivered: 4,
  };
  const currentIndex = stageIndexMap[orderStatus] ?? 0;
  const progressMap = [18, 40, 62, 84, 100];

  const toneMap = {
    Pending: 'pending',
    Packed: 'packed',
    Shipped: 'transit',
    'Out for Delivery': 'ofd',
    Delivered: 'delivered',
  };

  const headlineMap = {
    Pending: 'Order Confirmed',
    Packed: 'Order Packed',
    Shipped: 'In Transit',
    'Out for Delivery': 'Out for Delivery',
    Delivered: order.deliveredAt
      ? `Delivered · ${formatDate(order.deliveredAt)}`
      : 'Delivered',
  };

  const sublineMap = {
    Pending: `Preparing hardware unit for packing${estDeliveryDate ? ` • Est. ${estDeliveryDate}` : ''}`,
    Packed: `Hardware packed & ready for courier dispatch${estDeliveryDate ? ` • Est. ${estDeliveryDate}` : ''}`,
    Shipped: `Moving smoothly toward ${order.shippingAddress?.city || 'destination hub'}${estDeliveryDate ? ` • Est. ${estDeliveryDate}` : ''}`,
    'Out for Delivery': `Courier en route in ${order.shippingAddress?.city || 'your area'}`,
    Delivered:
      order.paymentMethod === 'COD'
        ? 'Handed over safely • COD Settled'
        : 'Delivered safely',
  };

  const packedShort = order.packedAt ? formatDate(order.packedAt) : 'Packed';
  const packedFull = order.packedAt ? formatDateTime(order.packedAt) : 'Packed & quality checked';

  const rawSteps = [
    {
      key: 'confirmed',
      code: '01',
      label: 'Confirmed',
      shortLabel: 'Confirmed',
      detail: 'Order verified & received',
      timestamp: placedShort,
      fullTimestamp: placedFull,
    },
    {
      key: 'packed',
      code: '02',
      label: 'Packed',
      shortLabel: 'Packed',
      detail: currentIndex >= 1 ? 'Packed & quality checked' : 'Awaiting packing',
      timestamp: currentIndex >= 1 ? packedShort : estShipDate ? `Est. ${estShipDate}` : 'Upcoming',
      fullTimestamp: currentIndex >= 1 ? packedFull : 'Awaiting packing',
    },
    {
      key: 'shipped',
      code: '03',
      label: 'Shipped',
      shortLabel: 'Shipped',
      detail: currentIndex >= 2 ? 'Dispatched from hub' : 'Awaiting dispatch',
      timestamp: currentIndex >= 2 ? estShipDate || 'In Transit' : estShipDate ? `Est. ${estShipDate}` : 'Pending',
      fullTimestamp: currentIndex >= 2 ? estShipDate || 'Dispatched' : 'Pending dispatch',
    },
    {
      key: 'ofd',
      code: '04',
      label: 'Out for Delivery',
      shortLabel: 'On the Way',
      detail:
        currentIndex >= 3
          ? `With courier in ${order.shippingAddress?.city || 'local hub'}`
          : 'Awaiting hub arrival',
      timestamp:
        currentIndex >= 3
          ? 'Today'
          : estDeliveryDate
            ? `Est. ${estDeliveryDate}`
            : 'Upcoming',
      fullTimestamp: currentIndex >= 3 ? 'Out with courier partner' : 'Awaiting hub arrival',
    },
    {
      key: 'delivered',
      code: '05',
      label: 'Delivered',
      shortLabel: 'Delivered',
      detail:
        currentIndex === 4
          ? 'Successfully delivered'
          : estDeliveryDate
            ? `Expected by ${estDeliveryDate}`
            : 'Scheduled',
      timestamp:
        currentIndex === 4
          ? order.deliveredAt
            ? formatDate(order.deliveredAt)
            : 'Delivered'
          : estDeliveryDate
            ? `By ${estDeliveryDate}`
            : 'Pending',
      fullTimestamp:
        currentIndex === 4
          ? order.deliveredAt
            ? formatDateTime(order.deliveredAt)
            : 'Delivered'
          : estDeliveryDate
            ? `Estimated ${estDeliveryDate}`
            : 'Pending delivery',
    },
  ];

  const steps = rawSteps.map((step, index) => {
    let state = 'upcoming';
    if (orderStatus === 'Delivered' || index < currentIndex) {
      state = 'done';
    } else if (index === currentIndex) {
      state = 'active';
    }
    return { ...step, state };
  });

  return {
    effectiveStatus: orderStatus,
    isItemCancelled: false,
    isOrderCancelled: false,
    tone: toneMap[orderStatus] || 'pending',
    badgeLabel: orderStatus,
    headline: headlineMap[orderStatus] || orderStatus,
    subline: sublineMap[orderStatus] || '',
    timestampText:
      orderStatus === 'Delivered' && order.deliveredAt
        ? formatDateTime(order.deliveredAt)
        : placedFull,
    progressPct: progressMap[currentIndex] ?? 22,
    reasonNote: '',
    steps,
    productMeta: {
      name: item?.name || 'Ordered Hardware',
      qty: item?.quantity || 1,
      unitPrice: formatINR(item?.salePrice || 0),
      lineTotal: formatINR(item?.lineTotal || 0),
      variantLabel: [item?.selectedColor, item?.selectedTier].filter(Boolean).join(' • '),
    },
  };
};
