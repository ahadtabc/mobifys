// PaymentFailedPage: unified inverse OrderSuccess ribbon layout with Wallet Shake cash-failed logo and payment method selector

import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Banknote,
  CreditCard,
  Package,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import {
  getUnavailableRetryWarning,
  getUnpaidOrderWarning,
  openRazorpayPayment,
  RAZORPAY_MAX_AMOUNT_INR,
} from '@/utils/razorpayCheckout';
import '@/styles/pages/user/cart/cartShared.css';
import '@/styles/pages/user/cart/PaymentFailedPage.css';

export default function PaymentFailedPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [order, setOrder] = useState(location.state?.order || null);
  const reason = location.state?.reason || 'Your online payment could not be completed.';
  const [paymentMethod, setPaymentMethod] = useState('RAZORPAY');
  const [walletBalance, setWalletBalance] = useState(0);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    let active = true;

    Promise.all([
      id && !location.state?.order
        ? axiosInstance.get(`/user/orders/${id}`).catch(() => null)
        : Promise.resolve(null),
      axiosInstance.get('/user/wallet').catch(() => ({ data: { balance: 0 } })),
    ]).then(([orderRes, walletRes]) => {
      if (!active) return;
      if (orderRes?.data?.order) {
        setOrder(orderRes.data.order);
      }
      setWalletBalance(Number(walletRes?.data?.balance || 0));
    });

    return () => {
      active = false;
    };
  }, [id, location.state?.order]);

  const orderTotal = Number(order?.finalTotal || 0);
  const canUseWallet = orderTotal > 0 ? walletBalance >= orderTotal : walletBalance > 0;
  const exceedsRazorpayLimit = orderTotal > RAZORPAY_MAX_AMOUNT_INR;
  const activePaymentMethod =
    exceedsRazorpayLimit && paymentMethod === 'RAZORPAY'
      ? canUseWallet
        ? 'WALLET'
        : 'COD'
      : paymentMethod;

  const handleConfirmPayment = async () => {
    if (!id || retrying) return;

    try {
      setRetrying(true);

      if (activePaymentMethod === 'RAZORPAY') {
        const { data } = await axiosInstance.post(`/user/orders/${id}/razorpay/retry`);
        const { order: refreshedOrder, razorpayOrder } = data;

        openRazorpayPayment({
          order: refreshedOrder,
          razorpayOrder,
          userEmail: user?.email || '',
          description: `Retry Order ${refreshedOrder.orderNumber}`,
          onSdkMissing: (msg) => {
            setRetrying(false);
            toast.error(msg);
          },
          onVerified: (verifiedOrder) => {
            setRetrying(false);
            toast.success('Payment successful!');
            navigate(`/order-success/${refreshedOrder._id}`, {
              replace: true,
              state: { order: verifiedOrder },
            });
          },
          onFailed: (failReason) => {
            setRetrying(false);
            toast.error(failReason);
          },
          onDismiss: () => {
            setRetrying(false);
            toast.error('Payment cancelled');
          },
        });
        return;
      }

      const { data } = await axiosInstance.post(`/user/orders/${id}/payment-method`, {
        paymentMethod: activePaymentMethod,
      });

      toast.success(data.message || 'Order confirmed');
      navigate(`/order-success/${id}`, {
        replace: true,
        state: { order: data.order },
      });
    } catch (err) {
      setRetrying(false);
      toast.error(err.response?.data?.message || 'Unable to process payment');
    }
  };

  const actionLabel = (() => {
    if (retrying) {
      if (activePaymentMethod === 'RAZORPAY') return 'Opening Razorpay...';
      if (activePaymentMethod === 'COD') return 'Confirming COD...';
      return 'Processing Wallet...';
    }
    if (activePaymentMethod === 'COD') return 'Confirm Cash on Delivery';
    if (activePaymentMethod === 'WALLET') return 'Pay with Wallet';
    return 'Retry Payment';
  })();

  return (
    <div className="cart-page pf-page">
      <section className="pf-ribbon-shell">
        <div className="pf-ribbon-banner">
          <div className="pf-ribbon-banner-left">
            <div className="cf-logo cf-v5" aria-hidden="true">
              <svg viewBox="0 0 64 64" className="cf-svg cf-v5-shake">
                <rect
                  x="10"
                  y="18"
                  width="44"
                  height="30"
                  rx="6"
                  fill="rgba(255,255,255,0.22)"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <path
                  d="M38 28 H54 V38 H38 A5 5 0 0 1 38 28 Z"
                  fill="rgba(255,255,255,0.32)"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <circle cx="43" cy="33" r="2.2" fill="#ffffff" />
                <circle cx="50" cy="18" r="9" fill="#fef08a" />
                <line
                  x1="50"
                  y1="13.5"
                  x2="50"
                  y2="19"
                  stroke="#991b1b"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="50" cy="22" r="1.4" fill="#991b1b" />
              </svg>
            </div>

            <div>
              <span className="pf-ribbon-eyebrow">PAYMENT FAILED</span>
              <h2>Your payment could not be completed.</h2>
              <p>
                {order?.orderNumber && (
                  <>
                    Order ID: <strong>{order.orderNumber}</strong> â€¢{' '}
                  </>
                )}
                {reason}
              </p>
            </div>
          </div>
        </div>

        <div className="pf-ribbon-card">
          <div className="pf-ribbon-main-col">
            <div className="pf-method-header">
              <Banknote size={16} color="#dc2626" />
              <strong style={{ fontSize: '14px' }}>Choose Payment Method</strong>
            </div>

            <label className={`pf-method-option ${activePaymentMethod === 'COD' ? 'is-selected' : ''}`}>
              <input
                type="radio"
                name="failed-payment-method"
                checked={activePaymentMethod === 'COD'}
                onChange={() => setPaymentMethod('COD')}
                style={{ accentColor: '#dc2626' }}
              />
              <div>
                <strong>Cash on Delivery (COD)</strong>
                <div className="pf-method-desc">
                  Pay in cash or UPI upon delivery of your order.
                </div>
              </div>
            </label>

            <label
              className={`pf-method-option ${activePaymentMethod === 'RAZORPAY' ? 'is-selected' : ''} ${
                exceedsRazorpayLimit ? 'is-disabled' : ''
              }`}
            >
              <input
                type="radio"
                name="failed-payment-method"
                checked={activePaymentMethod === 'RAZORPAY'}
                disabled={exceedsRazorpayLimit}
                onChange={() => setPaymentMethod('RAZORPAY')}
                style={{ accentColor: '#dc2626' }}
              />
              <CreditCard size={16} color="#dc2626" />
              <div>
                <strong>Online Payment (Razorpay)</strong>
                <div className="pf-method-desc">
                  {exceedsRazorpayLimit
                    ? `Razorpay online payments are limited to â‚¹${RAZORPAY_MAX_AMOUNT_INR.toLocaleString('en-IN')} per order. Please use COD or Wallet.`
                    : 'Pay securely via UPI, Cards, or Netbanking (Test Mode).'}
                </div>
              </div>
            </label>

            <label
              className={`pf-method-option ${activePaymentMethod === 'WALLET' ? 'is-selected' : ''} ${
                !canUseWallet ? 'is-disabled' : ''
              }`}
            >
              <input
                type="radio"
                name="failed-payment-method"
                checked={activePaymentMethod === 'WALLET'}
                disabled={!canUseWallet}
                onChange={() => setPaymentMethod('WALLET')}
                style={{ accentColor: '#dc2626' }}
              />
              <Wallet size={16} color="#dc2626" />
              <div>
                <strong>
                  Mobifys Wallet (Available: â‚¹{walletBalance.toLocaleString('en-IN')})
                </strong>
                <div className="pf-method-desc">
                  {canUseWallet
                    ? 'Pay instantly using your wallet balance.'
                    : 'Insufficient wallet balance for this order.'}
                </div>
              </div>
            </label>
          </div>

          <div className="pf-ribbon-side-col">
            <div className="pf-summary-panel">
              <div className="pf-method-header" style={{ marginBottom: 0 }}>
                <Receipt size={14} color="#dc2626" />
                <strong
                  style={{
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#6b7280',
                  }}
                >
                  Payment Summary
                </strong>
              </div>
              <div className="pf-summary-row">
                <span>Order Reference</span>
                <strong>{order?.orderNumber || 'Pending'}</strong>
              </div>
              <div className="pf-summary-row">
                <span>Order Total</span>
                <strong>
                  {orderTotal > 0 ? `â‚¹${orderTotal.toLocaleString('en-IN')}` : 'â€”'}
                </strong>
              </div>
              <div className="pf-summary-row">
                <span>Payment Status</span>
                <span className="pf-status-pill">Failed</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: order?.isRetryStockUnavailable ? '#fef2f2' : '#fffbeb',
                border: `1px solid ${
                  order?.isRetryStockUnavailable ? '#fecaca' : '#fde68a'
                }`,
                color: order?.isRetryStockUnavailable ? '#b91c1c' : '#92400e',
                fontSize: '12px',
                lineHeight: 1.45,
                fontWeight: 500,
              }}
            >
              <AlertTriangle
                size={15}
                style={{
                  flexShrink: 0,
                  marginTop: '1px',
                  color: order?.isRetryStockUnavailable ? '#dc2626' : '#d97706',
                }}
              />
              <span>
                {order?.isRetryStockUnavailable
                  ? getUnavailableRetryWarning(order)
                  : getUnpaidOrderWarning(order)}
              </span>
            </div>

            <div className="pf-actions-stack">
              <button
                type="button"
                className="btn-cart-browse"
                style={{ width: '100%' }}
                onClick={handleConfirmPayment}
                disabled={retrying || Boolean(order?.isRetryStockUnavailable)}
              >
                <RefreshCw size={15} />
                {order?.isRetryStockUnavailable ? 'Product Out of Stock' : actionLabel}
              </button>

              <div className="pf-actions-secondary-row">
                <Link to="/profile/orders" className="btn-cart-secondary" style={{ width: '100%' }}>
                  <Package size={15} />
                  My Orders
                </Link>

                <Link to="/products" className="btn-cart-secondary" style={{ width: '100%' }}>
                  <ShoppingBag size={15} />
                  Shop More
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
