// OrderSuccessPage: full-width Floating Ribbon Banner confirmation screen with 3D ribbon seal and 2-column manifest

import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  FileText,
  MapPin,
  Package,
  Receipt,
  ShoppingBag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import './cartShared.css';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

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

  const addr = order.shippingAddress || {};
  const shippingLine = [
    addr.address,
    addr.street,
    addr.city,
    addr.state,
    addr.pin,
  ]
    .filter(Boolean)
    .join(', ');

  const items = order.items || [];
  const subtotalSale = Number(order.subtotalSale || 0);
  const couponDiscount = Number(order.couponDiscount || order.coupon?.discountAmount || 0);
  const taxAmount = Number(order.taxAmount || 0);
  const shippingFee = Number(order.shippingFee || 0);
  const finalTotal = Number(order.finalTotal || 0);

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

      <section className="order-ribbon-shell">
        <div className="order-ribbon-banner">
          <div className="order-ribbon-banner-left">
            {/* 3D Folded Ribbon Seal Logo */}
            <svg
              width="74"
              height="74"
              viewBox="0 0 88 88"
              style={{ display: 'block', flexShrink: 0 }}
              aria-hidden="true"
            >
              <path d="M26 52L18 76L34 68L44 76L54 68L70 76L62 52" fill="#047857" />
              <circle cx="44" cy="38" r="26" fill="#10B981" stroke="#FFFFFF" strokeWidth="3" />
              <circle cx="44" cy="38" r="19" fill="#059669" />
              <path
                d="M35 38.5L41.5 45L54 32"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <div>
              <span className="order-ribbon-eyebrow">ORDER CONFIRMED</span>
              <h2>Thank you! Your order has been placed.</h2>
              <p>
                Order ID: <strong>{order.orderNumber}</strong> • We have begun preparing
                your robotics hardware for dispatch.
              </p>
            </div>
          </div>
        </div>

        <div className="order-ribbon-card">
          <div className="order-ribbon-main-col">
            <div className="order-success-section-head">
              <span className="order-ribbon-label">
                <Package size={13} /> Ordered Items ({items.length})
              </span>
            </div>

            <div className="order-success-items-list">
              {items.map((item, idx) => {
                const qty = Number(item.quantity || 1);
                const unitPrice = Number(item.salePrice || 0);
                const lineTotal =
                  item.lineTotal != null ? Number(item.lineTotal) : unitPrice * qty;
                const variantLabel = [item.selectedColor, item.selectedTier]
                  .filter(Boolean)
                  .join(' • ');

                return (
                  <div
                    key={item._id || `${item.product || item.name}-${idx}`}
                    className="order-success-item-row"
                  >
                    <span className="order-success-item-index">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="order-success-item-thumb"
                        loading="lazy"
                      />
                    ) : (
                      <div className="order-success-item-thumb" aria-hidden="true">
                        <Package size={18} />
                      </div>
                    )}
                    <div className="order-success-item-info">
                      <div className="order-success-item-name">{item.name}</div>
                      {(variantLabel || unitPrice > 0) && (
                        <div className="order-success-item-meta">
                          {variantLabel && <span>{variantLabel}</span>}
                          {variantLabel && unitPrice > 0 && <span>•</span>}
                          {unitPrice > 0 && <span>{formatINR(unitPrice)} each</span>}
                        </div>
                      )}
                    </div>
                    <div className="order-success-item-qty" aria-label={`Quantity ${qty}`}>
                      <span className="order-success-qty-label">QTY</span>
                      <strong className="order-success-qty-val">{qty}</strong>
                    </div>
                    <span className="order-success-item-price">
                      {lineTotal > 0 ? formatINR(lineTotal) : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="order-ribbon-side-col">
            <div className="order-ribbon-panel">
              <div className="order-ribbon-label-row">
                <span className="order-ribbon-label">
                  <MapPin size={13} /> Delivering To
                </span>
                {addr.label && <span className="order-success-pill">{addr.label}</span>}
              </div>
              {(addr.recipientName || addr.phone) && (
                <div className="order-success-recipient">
                  {addr.recipientName}
                  {addr.recipientName && addr.phone ? ' ' : ''}
                  {addr.phone && <span>• {addr.phone}</span>}
                </div>
              )}
              <div className="order-success-address-line">
                {shippingLine || 'Saved delivery address'}
              </div>
            </div>

            <div className="order-ribbon-panel">
              <span className="order-ribbon-label">
                <Receipt size={13} /> Payment Summary
              </span>
              <div className="order-ribbon-breakdown">
                <div className="order-ribbon-breakdown-row">
                  <span>Order ID</span>
                  <strong>{order.orderNumber}</strong>
                </div>
                {subtotalSale > 0 && (
                  <div className="order-ribbon-breakdown-row">
                    <span>Items Subtotal</span>
                    <span>{formatINR(subtotalSale)}</span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div className="order-ribbon-breakdown-row is-discount">
                    <span>Coupon Discount</span>
                    <span>−{formatINR(couponDiscount)}</span>
                  </div>
                )}
                <div className="order-ribbon-breakdown-row">
                  <span>Taxes (18% GST)</span>
                  <span style={{ color: taxAmount > 0 ? undefined : '#059669', fontWeight: 600 }}>
                    {taxAmount > 0 ? formatINR(taxAmount) : 'Included'}
                  </span>
                </div>
                <div className="order-ribbon-breakdown-row">
                  <span>Shipping</span>
                  <span style={{ color: shippingFee > 0 ? undefined : '#059669', fontWeight: 600 }}>
                    {shippingFee > 0 ? formatINR(shippingFee) : 'FREE'}
                  </span>
                </div>
                <div className="order-ribbon-breakdown-row is-total">
                  <span>Total ({order.paymentMethod || 'COD'})</span>
                  <span>{formatINR(finalTotal)}</span>
                </div>
              </div>
            </div>

            <div className="order-ribbon-actions">
              <Link to={`/profile/orders/${order._id}`} className="btn-cart-browse">
                <FileText size={15} /> View Order Details <ArrowRight size={14} />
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
                <ShoppingBag size={15} /> Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
