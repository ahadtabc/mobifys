// OrderSuccessPage: thank-you confirmation screen with illustration, summary, and order detail link

import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowRight, ChevronRight, FileText, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import './cartShared.css';

export default function OrderSuccessPage() {
  const { id } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!location.state?.order && Boolean(id));

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (order || !id) return;

    let active = true;
    axiosInstance
      .get(`/user/orders/${id}`)
      .then(({ data }) => {
        if (active) setOrder(data.order);
      })
      .catch((err) => {
        if (active && !err?.isBlockedLogout) {
          toast.error(err.response?.data?.message || 'Unable to load order details');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, order]);

  if (loading) {
    return (
      <div className="cart-page">
        <div className="cart-loading-card">Loading order confirmation...</div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="cart-page">
        <div className="cart-empty-card">
          <h2>Order confirmation unavailable</h2>
          <p>View your placed orders from your account dashboard.</p>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Link to="/profile/orders" className="btn-cart-browse">
              My Orders
            </Link>
            <Link
              to="/products"
              className="btn-cart-browse"
              style={{
                backgroundColor: '#ffffff',
                color: '#111827',
                border: '1px solid #e5e7eb',
              }}
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const shippingLine = [
    order.shippingAddress?.address,
    order.shippingAddress?.street,
    order.shippingAddress?.city,
    order.shippingAddress?.state,
    order.shippingAddress?.pin,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="cart-page">
      <nav className="cart-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <strong>Order Confirmed</strong>
      </nav>

      <div className="cart-header-row">
        <h1>Order Confirmed</h1>
        <div className="cart-stepper">
          <span>1 Cart</span>
          <span>—</span>
          <span>2 Delivery &amp; Payment</span>
          <span>—</span>
          <span className="cart-step-active">
            <span className="cart-step-num">3</span> Confirmation
          </span>
        </div>
      </div>

      <div
        className="cart-empty-card"
        style={{ maxWidth: '680px', margin: '0 auto', padding: '40px 28px' }}
      >
        {/* Order Success Illustration */}
        <svg
          width="140"
          height="112"
          viewBox="0 0 140 112"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle cx="70" cy="56" r="46" fill="#ECFDF5" />
          <rect
            x="38"
            y="42"
            width="64"
            height="46"
            rx="10"
            fill="#FFFFFF"
            stroke="#10B981"
            strokeWidth="2.5"
          />
          <path d="M38 56H102" stroke="#D1FAE5" strokeWidth="2.5" />
          <path
            d="M46 42L54 28H86L94 42"
            fill="#FFF7ED"
            stroke="#FF5722"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="98" cy="28" r="14" fill="#10B981" />
          <path
            d="M92 28L96 32L104 24"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="36" r="3" fill="#FF5722" fillOpacity="0.45" />
          <circle cx="118" cy="76" r="4" fill="#10B981" fillOpacity="0.35" />
        </svg>

        <h2>Thank you! Your order has been placed.</h2>
        <p style={{ maxWidth: '480px' }}>
          We have received your order{' '}
          <strong>{order.orderNumber}</strong> and will begin preparing your robotics
          hardware for dispatch.
        </p>

        <div
          style={{
            width: '100%',
            textAlign: 'left',
            padding: '16px 18px',
            borderRadius: '12px',
            backgroundColor: '#f9fafb',
            border: '1px solid #e5e7eb',
            fontSize: '12.5px',
            color: '#374151',
            display: 'grid',
            gap: '8px',
            marginTop: '6px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <span>
              <strong>Order ID:</strong> {order.orderNumber}
            </span>
            <span>
              <strong>Total Payable:</strong>{' '}
              ₹{Number(order.finalTotal || 0).toLocaleString('en-IN')} ({order.paymentMethod || 'COD'})
            </span>
          </div>
          <div>
            <strong>Delivering to:</strong> {shippingLine || 'Saved delivery address'}
          </div>
          <div>
            <strong>Items ({order.items?.length || 0}):</strong>{' '}
            {(order.items || [])
              .map((item) => `${item.name} × ${item.quantity}`)
              .join(', ')}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            justifyContent: 'center',
            marginTop: '10px',
          }}
        >
          <Link
            to={`/profile/orders/${order._id}`}
            className="btn-cart-browse"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}
          >
            <FileText size={15} /> View Order Details <ArrowRight size={14} />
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
              gap: '7px',
            }}
          >
            <ShoppingBag size={15} /> Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}