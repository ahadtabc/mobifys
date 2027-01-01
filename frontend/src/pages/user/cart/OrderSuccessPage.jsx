// OrderSuccessPage: inverse PaymentFailedPage ribbon layout â€” simple, clean Mobifys confirmation

import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  Package,
  Receipt,
  ShoppingBag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import '@/styles/pages/user/cart/cartShared.css';
import '@/styles/pages/user/cart/OrderSuccessPage.css';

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
        <div className="cart-loading-card">
          <TimelessLoader section label="Loading order confirmation..." />
        </div>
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

  const items = order.items || [];
  const orderTotal = Number(order.finalTotal || 0);
  const paymentLabel = order.paymentStatus === 'Paid' ? 'Paid' : 'Confirmed';

  return (
    <div className="cart-page os-page">
      <section className="os-ribbon-shell">
        <div className="os-ribbon-banner">
          <div className="os-ribbon-banner-left">
            <div className="cs-logo" aria-hidden="true">
              <svg viewBox="0 0 64 64" className="cs-svg">
                <circle
                  cx="32"
                  cy="32"
                  r="24"
                  fill="rgba(255,255,255,0.2)"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <circle cx="32" cy="32" r="17" fill="rgba(255,255,255,0.25)" />
                <path
                  d="M23.5 32.5 L29.5 38.5 L41.5 26"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div>
              <span className="os-ribbon-eyebrow">ORDER CONFIRMED</span>
              <h2>Thank you! Your order has been placed.</h2>
              <p>
                Order ID: <strong>{order.orderNumber}</strong> â€¢ We have begun preparing
                your robotics hardware for dispatch.
              </p>
            </div>
          </div>
        </div>

        <div className="os-ribbon-card">
          <div className="os-ribbon-main-col">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="os-section-header">
                <Package size={16} color="#059669" />
                <strong style={{ fontSize: '14px' }}>
                  Ordered {items.length === 1 ? 'Product' : `Products (${items.length})`}
                </strong>
              </div>

              <div className="os-items-list">
                {items.map((item, idx) => {
                  const qty = Number(item.quantity || 1);
                  const unitPrice = Number(item.salePrice || 0);
                  const lineTotal =
                    item.lineTotal != null ? Number(item.lineTotal) : unitPrice * qty;
                  const variantLabel = [
                    `Qty ${qty}`,
                    item.selectedColor,
                    item.selectedTier,
                  ]
                    .filter(Boolean)
                    .join(' â€¢ ');

                  return (
                    <div
                      key={item._id || `${item.product || item.name}-${idx}`}
                      className="os-item-card"
                    >
                      <div className="os-item-left">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="os-item-thumb"
                            loading="lazy"
                          />
                        ) : (
                          <span className="os-item-thumb" aria-hidden="true">
                            <Package size={18} />
                          </span>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div className="os-item-name">{item.name}</div>
                          <div className="os-item-meta">{variantLabel}</div>
                        </div>
                      </div>
                      <div className="os-item-price">
                        {lineTotal > 0 ? `â‚¹${lineTotal.toLocaleString('en-IN')}` : 'â€”'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="os-tracker-box">
              <div className="os-tracker-head">
                
              </div>
              <div className="os-tracker-steps">
                <div className="os-tracker-step">
                  <div className="os-tracker-bar is-active" />
                  <span className="os-tracker-label is-active">Confirmed</span>
                </div>
                <div className="os-tracker-step">
                  <div className="os-tracker-bar" />
                  <span className="os-tracker-label">Packed</span>
                </div>
                <div className="os-tracker-step">
                  <div className="os-tracker-bar" />
                  <span className="os-tracker-label">Shipped</span>
                </div>
                <div className="os-tracker-step">
                  <div className="os-tracker-bar" />
                  <span className="os-tracker-label">Delivered</span>
                </div>
              </div>
            </div>
          </div>

          <div className="os-ribbon-side-col">
            <div className="os-summary-panel">
              <div className="os-section-header" style={{ marginBottom: 0 }}>
                <Receipt size={14} color="#059669" />
                <strong
                  style={{
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#6b7280',
                  }}
                >
                  Order Summary
                </strong>
              </div>
              <div className="os-summary-row">
                <span>Order Reference</span>
                <strong>{order.orderNumber}</strong>
              </div>
              <div className="os-summary-row">
                <span>Order Total</span>
                <strong>
                  {orderTotal > 0 ? `â‚¹${orderTotal.toLocaleString('en-IN')}` : 'â€”'}
                </strong>
              </div>
              <div className="os-summary-row">
                <span>Payment Method</span>
                <strong>{order.paymentMethod || 'COD'}</strong>
              </div>
              <div className="os-summary-row">
                <span>Status</span>
                <span className="os-status-pill">{paymentLabel}</span>
              </div>
            </div>

            <div className="os-actions-stack">
              <Link
                to={`/profile/orders/${order._id}`}
                className="btn-cart-browse"
                style={{ width: '100%' }}
              >
                <FileText size={15} />
                View Order Details <ArrowRight size={14} />
              </Link>

              <div className="os-actions-secondary-row">
                <Link
                  to="/profile/orders"
                  className="btn-cart-secondary"
                  style={{ width: '100%' }}
                >
                  <Package size={14} /> My Orders
                </Link>
                <Link
                  to="/products"
                  className="btn-cart-secondary"
                  style={{ width: '100%' }}
                >
                  <ShoppingBag size={14} /> Shop More
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
