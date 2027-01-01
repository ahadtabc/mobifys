// Shared Razorpay Checkout helper and order retry-payment eligibility check

import axiosInstance from '@/api/axiosInstance';
import { normalizeOrderStatus } from '@/pages/user/account/components/orderTimelineVariants';

export const RAZORPAY_MAX_AMOUNT_INR = 500000;

export function canUserRetryPayment(order) {
  if (!order) return false;
  if (order.paymentMethod !== 'RAZORPAY') return false;
  if (order.paymentStatus === 'Paid') return false;
  if (order.isRetryStockUnavailable) return false;
  const normalizedStatus = normalizeOrderStatus(order.status);
  if (normalizedStatus === 'Cancelled') return false;
  if (normalizedStatus === 'Returned' && order.paymentStatus === 'Refunded') return false;
  return true;
}

export function getUnavailableRetryWarning(order) {
  const items = Array.isArray(order?.unavailableItems) ? order.unavailableItems : [];
  const itemText = items.length > 0 ? ` (${items.join(', ')})` : '';
  return `Product unavailable / out of stock${itemText} — another customer completed the purchase. You can cancel this order or it will auto-cancel within 12 hours.`;
}

export function getUnpaidOrderWarning(order) {
  const baseMessage =
    'Payment incomplete — this order will be automatically cancelled within 12 hours';
  if (!order?.createdAt) {
    return `${baseMessage} if payment is not completed.`;
  }
  const createdMs = new Date(order.createdAt).getTime();
  if (!Number.isFinite(createdMs)) {
    return `${baseMessage} if payment is not completed.`;
  }
  const deadlineLabel = new Date(createdMs + 12 * 60 * 60 * 1000).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${baseMessage} (by ${deadlineLabel}) if payment is not completed.`;
}

export function openRazorpayPayment({
  order,
  razorpayOrder,
  userEmail = '',
  description,
  onVerified,
  onFailed,
  onDismiss,
  onSdkMissing,
}) {
  if (!window.Razorpay) {
    onSdkMissing?.('Razorpay SDK failed to load. Refresh and try again.');
    return;
  }

  let handled = false;

  const options = {
    key: import.meta.env.VITE_RAZORPAY_KEY_ID,
    amount: razorpayOrder.amount,
    currency: razorpayOrder.currency || 'INR',
    name: 'Mobifys',
    description: description || `Order ${order.orderNumber}`,
    order_id: razorpayOrder.id,
    prefill: {
      name: order.shippingAddress?.recipientName || '',
      email: userEmail || '',
      contact: order.shippingAddress?.phone || '',
    },
    retry: {
      enabled: false,
    },
    theme: { color: '#ff5722' },
    handler: async (response) => {
      handled = true;
      try {
        const { data } = await axiosInstance.post('/user/orders/razorpay/verify', {
          orderId: order._id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        });
        onVerified?.(data.order || order);
      } catch (err) {
        onFailed?.(err.response?.data?.message || 'Payment verification failed');
      }
    },
    modal: {
      ondismiss: async () => {
        if (handled) return;
        await axiosInstance
          .post('/user/orders/razorpay/fail', { orderId: order._id })
          .catch(() => {});
        onDismiss?.('Payment cancelled by user');
      },
    },
  };

  const rzpInstance = new window.Razorpay(options);
  rzpInstance.on('payment.failed', async (resp) => {
    handled = true;
    await axiosInstance
      .post('/user/orders/razorpay/fail', { orderId: order._id })
      .catch(() => {});
    onFailed?.(resp?.error?.description || 'Payment failed');
  });
  rzpInstance.open();
}
