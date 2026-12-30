// Shared Razorpay Checkout helper and order retry-payment eligibility check

import axiosInstance from '@/api/axiosInstance';
import { normalizeOrderStatus } from '@/pages/user/account/components/orderTimelineVariants';

export const RAZORPAY_MAX_AMOUNT_INR = 500000;

export function canUserRetryPayment(order) {
  if (!order) return false;
  if (order.paymentMethod !== 'RAZORPAY') return false;
  if (order.paymentStatus === 'Paid') return false;
  if (normalizeOrderStatus(order.status) === 'Cancelled') return false;
  return true;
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
