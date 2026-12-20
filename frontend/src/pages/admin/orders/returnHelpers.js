// Admin Return Helpers: status mapping, refund estimation, and lifecycle spine builder

export const RETURN_ITEM_STATUSES = [
  'Return Requested',
  'Return Approved',
  'Return Rejected',
  'Returned',
];

export const RETURN_STATUS_LABEL = {
  Requested: 'Return Requested',
  Approved: 'Approved for Pickup',
  Completed: 'Returned & Refunded',
  Rejected: 'Declined',
  None: 'No Return',
};

const PAYMENT_METHOD_LABELS = {
  COD: 'Cash on Delivery (COD)',
  UPI: 'UPI',
  CARD: 'Credit / Debit Card',
  WALLET: 'Mobifys Wallet',
  RAZORPAY: 'Online (Razorpay)',
};

export const formatPaymentMethodLabel = (method) => {
  const key = String(method || 'COD').trim().toUpperCase();
  return PAYMENT_METHOD_LABELS[key] || method || 'COD';
};

export const getEffectiveReturnStatus = (order) => {
  if (!order) return 'None';
  if (order.returnStatus && order.returnStatus !== 'None') {
    return order.returnStatus;
  }
  const itemStatuses = (order.items || []).map((item) => item.status);
  if (itemStatuses.includes('Return Requested')) return 'Requested';
  if (itemStatuses.includes('Return Approved')) return 'Approved';
  if (itemStatuses.includes('Returned') || order.status === 'Returned') return 'Completed';
  if (itemStatuses.includes('Return Rejected')) return 'Rejected';
  return 'None';
};

// Mirrors backend proportional coupon-adjusted refund calculation
export const estimateRefundForItems = (order, targetItems = []) => {
  if (!order || order.paymentStatus !== 'Paid' || !targetItems.length) return 0;

  const remainingRefundable = Math.max(
    0,
    Number(order.finalTotal || 0) - Number(order.refundAmount || 0)
  );
  if (remainingRefundable <= 0) return 0;

  const nonCancelledLeft = (order.items || []).filter(
    (item) =>
      item.status !== 'Cancelled' &&
      item.status !== 'Returned' &&
      !targetItems.some((ret) => String(ret._id) === String(item._id))
  );

  if (nonCancelledLeft.length === 0) {
    return remainingRefundable;
  }

  const itemsSaleSum = targetItems.reduce(
    (sum, item) => sum + (Number(item.lineTotal) || 0),
    0
  );
  const totalNonCancelledSale = (order.items || [])
    .filter((item) => item.status !== 'Cancelled')
    .reduce((sum, item) => sum + (Number(item.lineTotal) || 0), 0);

  if (totalNonCancelledSale <= 0) return 0;

  const couponRatio =
    Number(order.couponDiscount || 0) * (itemsSaleSum / totalNonCancelledSale);
  const computed = Math.max(0, Math.round(itemsSaleSum - couponRatio));
  return Math.min(remainingRefundable, computed);
};

export const buildReturnTimelineSteps = (order, effectiveStatus, formatDateFn) => {
  const isRejected = effectiveStatus === 'Rejected';
  const isApproved = effectiveStatus === 'Approved';
  const isCompleted = effectiveStatus === 'Completed';

  const requestedTime = order?.returnRequestedAt
    ? formatDateFn(order.returnRequestedAt)
    : 'Submitted';
  const reviewedTime = order?.returnReviewedAt
    ? formatDateFn(order.returnReviewedAt)
    : isRejected || isApproved || isCompleted
      ? 'Reviewed'
      : 'Pending';
  const completedTime = order?.returnedAt
    ? formatDateFn(order.returnedAt)
    : isCompleted
      ? 'Finalized'
      : 'Pending';

  if (isRejected) {
    return [
      {
        key: 'requested',
        label: 'Return Requested',
        state: 'done',
        timestamp: requestedTime,
        detail: order?.returnReason || 'Customer submitted return request',
      },
      {
        key: 'declined',
        label: 'Request Declined',
        state: 'cancelled',
        timestamp: reviewedTime,
        detail: order?.returnAdminNote || 'Return request declined after admin review',
      },
    ];
  }

  return [
    {
      key: 'requested',
      label: 'Return Requested',
      state: isApproved || isCompleted ? 'done' : 'active',
      timestamp: requestedTime,
      detail: 'Customer initiated return within 7-day window',
    },
    {
      key: 'approved',
      label: 'Pickup Approved',
      state: isCompleted ? 'done' : isApproved ? 'active' : 'upcoming',
      timestamp: reviewedTime,
      detail: isApproved || isCompleted
        ? 'Pickup approved and quality check scheduled'
        : 'Awaiting admin review to schedule pickup',
    },
    {
      key: 'completed',
      label: 'Returned & Refunded',
      state: isCompleted ? 'returned' : 'upcoming',
      timestamp: completedTime,
      detail: isCompleted
        ? order?.refundCredited
          ? 'Stock restored and wallet refund credited'
          : 'Item returned and stock restored'
        : 'Restores inventory stock and credits wallet',
    },
  ];
};
