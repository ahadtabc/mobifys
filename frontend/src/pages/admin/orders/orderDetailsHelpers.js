// OrderDetailsPage helpers: payment labels and item-key utilities

export const PAYMENT_METHOD_LABELS = {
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

export const getItemKey = (item) => String(item?._id || item?.product || '');

export const getActiveItemKeys = (ord) =>
  (ord?.items || [])
    .filter((entry) => String(entry?.status || 'Active').toLowerCase() !== 'cancelled')
    .map(getItemKey)
    .filter(Boolean);
