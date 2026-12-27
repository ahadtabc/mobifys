// PaymentFailedPage: failure screen with retry payment and redirect actions

import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, RefreshCw, ShoppingBag, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import './cartShared.css';

export default function PaymentFailedPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const order = location.state?.order || null;
  const reason = location.state?.reason || 'Your online payment could not be completed.';
  const [retrying, setRetrying] = useState(false);

  const handleRetryPayment = async () => {
    if (!id || retrying) return;
    if (!window.Razorpay) {
      toast.error('Razorpay SDK not loaded. Please refresh.');
      return;
    }

    try {
      setRetrying(true);
      const { data } = await axiosInstance.post(`/user/orders/${id}/razorpay/retry`);
      const { order: refreshedOrder, razorpayOrder } = data;

      const rzp = new window.Razorpay({
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || 'INR',
        name: 'Mobifys',
        description: `Retry Order ${refreshedOrder.orderNumber}`,
        order_id: razorpayOrder.id,
        theme: { color: '#ff5722' },
        handler: async (response) => {
          try {
            const verifyRes = await axiosInstance.post('/user/orders/razorpay/verify', {
              orderId: refreshedOrder._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success('Payment successful!');
            navigate(`/order-success/${refreshedOrder._id}`, {
              replace: true,
              state: { order: verifyRes.data.order || refreshedOrder },
            });
          } catch (err) {
            toast.error(err.response?.data?.message || 'Payment verification failed');
          }
        },
      });

      rzp.on('payment.failed', (resp) => {
        toast.error(resp?.error?.description || 'Payment failed again. Please try another method.');
      });

      rzp.open();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to retry payment');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="cart-page">
      <div className="cart-empty-card" style={{ maxWidth: '560px', margin: '36px auto' }}>
        <div
          style={{
            width: '68px',
            height: '68px',
            borderRadius: '50%',
            backgroundColor: '#fef2f2',
            color: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px',
          }}
        >
          <AlertTriangle size={34} />
        </div>

        <h2 style={{ color: '#111827', marginBottom: '8px' }}>Payment Failed</h2>
        <p style={{ color: '#6b7280', marginBottom: '6px' }}>{reason}</p>
        {order?.orderNumber && (
          <p style={{ fontSize: '13px', color: '#374151', marginBottom: '18px' }}>
            Order Reference: <strong>{order.orderNumber}</strong>
          </p>
        )}

        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-cart-browse"
            onClick={handleRetryPayment}
            disabled={retrying}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={15} />
            {retrying ? 'Opening Razorpay...' : 'Retry Payment'}
          </button>

          <Link
            to="/profile/orders"
            className="btn-cart-browse"
            style={{
              backgroundColor: '#ffffff',
              color: '#111827',
              border: '1px solid #e5e7eb',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Package size={15} />
            My Orders
          </Link>

          <Link
            to="/products"
            className="btn-cart-browse"
            style={{
              backgroundColor: '#ffffff',
              color: '#111827',
              border: '1px solid #e5e7eb',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ShoppingBag size={15} />
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}