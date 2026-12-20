// Shared Formatting & Status Helpers: currency, dates, and order status badge styles

export const formatINR = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN')}`;

export const formatDate = (dateValue, fallback = '—') => {
  if (!dateValue) return fallback;
  return new Date(dateValue).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTime = (dateValue, fallback = '—') => {
  if (!dateValue) return fallback;
  return new Date(dateValue).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const ORDER_STATUS_STYLES = {
  Delivered: { color: '#059669' },
  Packed: { color: '#d97706' },
  Shipped: { color: '#2563eb' },
  'Out for Delivery': { color: '#2563eb' },
  Cancelled: { color: '#dc2626' },
  Returned: { color: '#7c3aed' },
  'Return Requested': { color: '#ea580c' },
  'Return Approved': { color: '#2563eb' },
  'Return Rejected': { color: '#dc2626' },
  Requested: { color: '#ea580c' },
  Approved: { color: '#2563eb' },
  Rejected: { color: '#dc2626' },
  Completed: { color: '#7c3aed' },
  Default: { color: '#ea580c' },
};

export const getOrderStatusBadgeStyle = (status) =>
  ORDER_STATUS_STYLES[status] || ORDER_STATUS_STYLES.Default;
