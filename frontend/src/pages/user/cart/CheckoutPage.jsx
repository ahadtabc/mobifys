// React Page — Purpose: Verifies cart stock and coupon pricing with the backend, lets the...

import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  ChevronRight,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Lock,
  PackageCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setCartData } from '@/redux/slices/cartSlice';
import './cartShared.css';

export default function CheckoutPage() {
  // --- Component State & Hooks ---
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const initialCouponCode = location.state?.coupon?.code || '';

  const [loading, setLoading] = useState(true);
  const [verifiedData, setVerifiedData] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  // --- Load Data on Mount (useEffect) ---
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    let active = true;

    Promise.all([
      axiosInstance.post('/user/cart/validate-checkout', {
        couponCode: initialCouponCode,
      }),
      axiosInstance.get('/user/addresses'),
    ])
      .then(([checkoutRes, addrRes]) => {
        if (!active) return;
        dispatch(setCartData(checkoutRes.data.cart));
        setVerifiedData(checkoutRes.data);
        const list = addrRes.data.addresses || [];
        setAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def?._id) setSelectedAddressId(def._id);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err.response?.data?.message ||
            'Checkout blocked: please review unavailable or out-of-stock items in your cart.'
        );
        navigate('/cart', { replace: true });
      });

    return () => {
      active = false;
    };
  }, [dispatch, navigate, initialCouponCode]);

  // --- Event Handlers (Clicks / Submits) ---
  const handlePlaceOrder = async () => {
    if (!selectedAddressId || placingOrder) return;
    try {
      setPlacingOrder(true);
      const { data } = await axiosInstance.post('/user/orders', {
        addressId: selectedAddressId,
        couponCode: verifiedData?.coupon?.code || '',
        paymentMethod: 'COD',
      });
      if (data.cart) {
        dispatch(setCartData(data.cart));
      }
      setPlacedOrder(data.order);
      toast.success(data.message || 'Order placed successfully');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          'Could not place order. Please review your cart and try again.'
      );
      if (err.response?.status === 400 || err.response?.status === 409) {
        navigate('/cart', { replace: true });
      }
    } finally {
      setPlacingOrder(false);
    }
  };

  // --- UI Render (JSX) ---
  if (placedOrder) {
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

        <div className="cart-empty-card" style={{ maxWidth: '640px', margin: '0 auto' }}>
          <div
            className="cart-empty-icon"
            style={{ backgroundColor: '#ecfdf5', color: '#059669' }}
          >
            <PackageCheck size={28} />
          </div>
          <h2>Thank you! Your order has been placed.</h2>
          <p>
            Order Reference: <strong>{placedOrder.orderNumber}</strong> • Total Payable:{' '}
            <strong>₹{Number(placedOrder.finalTotal).toLocaleString('en-IN')}</strong> (Cash on
            Delivery)
          </p>
          <div
            style={{
              width: '100%',
              textAlign: 'left',
              padding: '14px 16px',
              borderRadius: '12px',
              backgroundColor: '#f9fafb',
              border: '1px solid #e5e7eb',
              fontSize: '12px',
              color: '#374151',
              display: 'grid',
              gap: '6px',
            }}
          >
            <div>
              <strong>Delivering to:</strong>{' '}
              {[
                placedOrder.shippingAddress?.address,
                placedOrder.shippingAddress?.street,
                placedOrder.shippingAddress?.city,
                placedOrder.shippingAddress?.state,
                placedOrder.shippingAddress?.pin,
              ]
                .filter(Boolean)
                .join(', ')}
            </div>
            <div>
              <strong>Items ({placedOrder.items?.length || 0}):</strong>{' '}
              {(placedOrder.items || [])
                .map((it) => `${it.name} × ${it.quantity}`)
                .join(', ')}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
            <Link to="/products" className="btn-cart-browse">
              Continue Shopping
            </Link>
            <Link
              to="/"
              className="btn-cart-browse"
              style={{
                backgroundColor: '#ffffff',
                color: '#111827',
                border: '1px solid #e5e7eb',
              }}
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !verifiedData) {
    return (
      <div className="cart-page">
        <div className="cart-loading-card">Verifying cart inventory and pricing...</div>
      </div>
    );
  }

  const { cart, coupon, couponDiscount = 0, finalTotal } = verifiedData;

  return (
    <div className="cart-page">
      {/* Breadcrumb Navigation */}
      <nav className="cart-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <Link to="/cart">My Cart</Link>
        <ChevronRight size={13} />
        <strong>Checkout</strong>
      </nav>

      <div className="cart-header-row">
        <h1>Delivery &amp; Checkout Verification</h1>
        <div className="cart-stepper">
          <span>1 Cart</span>
          <span>—</span>
          <span className="cart-step-active">
            <span className="cart-step-num">2</span> Delivery &amp; Payment
          </span>
          <span>—</span>
          <span>3 Confirmation</span>
        </div>
      </div>

      <div className="cart-layout-grid">
        <div className="cart-items-col">
          {/* Delivery Address Selector */}
          <div className="cart-address-banner" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MapPin size={16} color="#ff5722" />
                <strong style={{ fontSize: '14px' }}>Select Delivery Address</strong>
              </div>
              <Link to="/profile/addresses/new" className="cart-address-edit-link">
                + Add Address
              </Link>
            </div>

            {addresses.length === 0 ? (
              <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '6px' }}>
                No saved addresses found. Add a delivery address before placing an order.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '8px', marginTop: '10px' }}>
                {addresses.map((addr) => (
                  <label
                    key={addr._id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: `1px solid ${selectedAddressId === addr._id ? '#ff5722' : '#e5e7eb'}`,
                      backgroundColor: selectedAddressId === addr._id ? '#fff7f2' : '#ffffff',
                      cursor: 'pointer',
                      fontSize: '12px',
                    }}
                  >
                    <input
                      type="radio"
                      name="checkout-address"
                      checked={selectedAddressId === addr._id}
                      onChange={() => setSelectedAddressId(addr._id)}
                      style={{ marginTop: '3px', accentColor: '#ff5722' }}
                    />
                    <div>
                      <strong>{addr.name}</strong> {addr.phone && `• ${addr.phone}`}
                      <div style={{ color: '#4b5563', marginTop: '2px' }}>
                        {[addr.address, addr.street, addr.city, addr.state, addr.pin]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Stock-Verified Cart Items List */}
          {cart.items.map((item) => (
            <div key={item._id || item.product._id} className="cart-item-card">
              <img
                src={item.product.images?.[0]}
                alt={item.product.name}
                className="cart-item-thumb"
              />
              <div className="cart-item-info">
                <div className="cart-item-top-row">
                  <span className="cart-item-category">
                    {item.product.category?.name || item.product.brand || 'ROBOTICS'}
                  </span>
                  <span className="cart-stock-badge success">
                    <CheckCircle2 size={11} style={{ verticalAlign: '-1px', marginRight: '3px' }} />
                    Stock Verified ({item.quantity} unit{item.quantity > 1 ? 's' : ''})
                  </span>
                </div>
                <div className="cart-item-title">{item.product.name}</div>
                {(item.selectedColor || item.selectedTier) && (
                  <div className="cart-item-variant">
                    {item.selectedColor && <span>Color: {item.selectedColor}</span>}
                    {item.selectedTier && <span>• Tier: {item.selectedTier}</span>}
                  </div>
                )}
                <div className="cart-item-price">
                  ₹{Number(item.lineSale).toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="cart-summary-card">
          <div className="cart-summary-header">
            <h2>Checkout Summary</h2>
            <span className="cart-items-count-pill">{cart.totalItems} Items</span>
          </div>

          <div className="cart-summary-rows">
            <div className="cart-summary-row">
              <span>Subtotal (MRP)</span>
              <strong>₹{cart.subtotalMrp.toLocaleString('en-IN')}</strong>
            </div>
            <div className="cart-summary-row">
              <span>Catalog Discount</span>
              <strong className="cart-text-success">
                −₹{cart.totalDiscount.toLocaleString('en-IN')}
              </strong>
            </div>
            {couponDiscount > 0 && (
              <div className="cart-summary-row">
                <span>Coupon ({coupon?.code})</span>
                <strong className="cart-text-success">
                  −₹{couponDiscount.toLocaleString('en-IN')}
                </strong>
              </div>
            )}
            <div className="cart-summary-row">
              <span>Shipping</span>
              <strong className="cart-text-success">FREE</strong>
            </div>
          </div>

          <div className="cart-grand-total-row">
            <div>
              <strong className="cart-grand-total-label">Payable Total</strong>
              <div className="cart-grand-total-note">Inventory locked &amp; verified</div>
            </div>
            <span className="cart-grand-total-value">
              ₹{Number(finalTotal ?? cart.subtotalSale).toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="button"
            disabled={!selectedAddressId || placingOrder}
            onClick={handlePlaceOrder}
            className="btn-checkout-primary"
          >
            <Lock size={14} />{' '}
            {placingOrder ? 'Placing Order...' : 'Place Order (Cash on Delivery)'}
          </button>

          <Link
            to="/cart"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 600,
              color: '#6b7280',
            }}
          >
            <ArrowLeft size={13} /> Back to Cart
          </Link>

          <div className="cart-trust-strip" style={{ gridTemplateColumns: '1fr' }}>
            <div className="cart-trust-card" style={{ flexDirection: 'row', justifyContent: 'center' }}>
              <ShieldCheck size={15} />
              <span>All cart items verified in stock and listed</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
