// React Page: Shopping Cart Page (CartPage)

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronRight,
  MapPin,
  Trash2,
  AlertTriangle,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  RotateCcw,
  Award,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../api/axiosInstance';
import { setCartData } from '../../redux/slices/cartSlice';
import './CartPage.css';

export default function CartPage() {
  // --- Component State & Hooks ---
  const dispatch = useDispatch();
  const cart = useSelector((state) => state.cart);
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // --- Load Data on Mount (useEffect) ---
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      axiosInstance.get('/user/cart'),
      axiosInstance.get('/user/addresses'),
    ]).then(([cartRes, addrRes]) => {
      if (!active) return;
      if (cartRes.status === 'fulfilled') {
        dispatch(setCartData(cartRes.value.data.cart));
      }
      if (addrRes.status === 'fulfilled') {
        const list = addrRes.value.data.addresses || [];
        setDefaultAddress(list.find((a) => a.isDefault) || list[0] || null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [dispatch]);

  // --- Event Handlers (Clicks / Submits) ---
  const handleQuantityChange = async (productId, action) => {
    try {
      setUpdatingId(productId);
      const { data } = await axiosInstance.patch('/user/cart/update', {
        productId,
        action,
      });
      dispatch(setCartData(data.cart));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update quantity');
      const refresh = await axiosInstance.get('/user/cart').catch(() => null);
      if (refresh?.data?.cart) {
        dispatch(setCartData(refresh.data.cart));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemoveItem = async (productId) => {
    try {
      setUpdatingId(productId);
      const { data } = await axiosInstance.delete(`/user/cart/remove/${productId}`);
      dispatch(setCartData(data.cart));
      toast.success(data.message || 'Item removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove item');
    } finally {
      setUpdatingId(null);
    }
  };

  // --- UI Render (JSX) ---
  if (loading) {
    return (
      <div className="cart-page">
        <p style={{ fontSize: '13px', color: '#6b7280' }}>Loading your shopping cart...</p>
      </div>
    );
  }

  return (
    <div className="cart-page">
      {/* Breadcrumb Navigation */}
      <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <strong style={{ color: '#111827' }}>My Cart</strong>
      </nav>

      <div className="cart-header-row">
        <h1>Shopping Cart</h1>
        <div className="cart-stepper">
          <span className="cart-step-active">
            <span className="cart-step-num">1</span> Cart
          </span>
          <span>—</span>
          <span>2 Delivery &amp; Payment</span>
          <span>—</span>
          <span>3 Confirmation</span>
        </div>
      </div>

      {cart.items.length === 0 ? (
        <div className="catalog-empty-state">
          <ShoppingBag size={38} color="#ff5722" />
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Your cart is empty</h2>
          <p style={{ fontSize: '12px', color: '#6b7280' }}>
            Explore our autonomous robotics catalog and add hardware units to get started.
          </p>
          <Link to="/products" className="btn-add-category">
            Browse Robotics Catalog
          </Link>
        </div>
      ) : (
        <div className="cart-layout-grid">
          {/* Left Column: Address + Items */}
          <div className="cart-items-col">
            {/* Delivery Address Banner */}
            <div className="cart-address-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
                <MapPin size={16} color="#ff5722" />
                <div>
                  {defaultAddress ? (
                    <>
                      <strong>
                        Deliver to: {defaultAddress.city} {defaultAddress.pin}
                      </strong>
                      <div style={{ color: '#059669', fontSize: '11px' }}>
                        ⚡ Free Express Delivery available
                      </div>
                    </>
                  ) : (
                    <strong>No delivery address selected</strong>
                  )}
                </div>
              </div>
              <Link
                to="/profile/addresses"
                style={{ fontSize: '12px', fontWeight: 700, color: '#ff5722' }}
              >
                Edit / Change
              </Link>
            </div>

            {/* Stock / Availability Warning Banner */}
            {cart.hasUnavailableItems && (
              <div className="cart-warning-banner">
                <AlertTriangle size={18} />
                <span>
                  One or more items in your cart are out of stock, exceed available stock, or are
                  no longer available. Remove or adjust them to proceed to checkout.
                </span>
              </div>
            )}

            {/* Cart Line Items List */}
            {cart.items.map((item) => {
              const p = item.product;
              const disabledItem = item.isOutOfStock || !item.isAvailable;
              const discountPct =
                p.regularPrice > p.salePrice
                  ? Math.round(((p.regularPrice - p.salePrice) / p.regularPrice) * 100)
                  : 0;

              return (
                <div
                  key={item._id || p._id}
                  className={`cart-item-card ${disabledItem || item.exceedsStock ? 'is-unavailable' : ''}`}
                >
                  <Link to={`/products/${p.slug || p._id}`}>
                    <img src={p.images?.[0]} alt={p.name} className="cart-item-thumb" />
                  </Link>

                  <div className="cart-item-info">
                    <div className="cart-item-top-row">
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          color: '#9ca3af',
                        }}
                      >
                        {p.category?.name || p.brand || 'ROBOTICS'}
                      </span>

                      {!item.isAvailable ? (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
                          • Unavailable / Unlisted
                        </span>
                      ) : item.isOutOfStock ? (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
                          • Out of Stock
                        </span>
                      ) : item.exceedsStock ? (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
                          • Only {p.stock} left in stock
                        </span>
                      ) : p.stock <= 5 ? (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#d97706' }}>
                          {p.stock} left
                        </span>
                      ) : (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#059669' }}>
                          • In Stock
                        </span>
                      )}
                    </div>

                    <Link to={`/products/${p.slug || p._id}`} className="cart-item-title">
                      {p.name}
                    </Link>

                    {(item.selectedColor || item.selectedTier) && (
                      <div style={{ fontSize: '11px', color: '#6b7280' }}>
                        {item.selectedColor && `Color: ${item.selectedColor} `}
                        {item.selectedTier && `• Tier: ${item.selectedTier}`}
                      </div>
                    )}

                    <div className="cart-item-controls-row">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                          <strong style={{ fontSize: '17px' }}>
                            ₹{Number(p.salePrice).toLocaleString('en-IN')}
                          </strong>
                          {p.regularPrice > p.salePrice && (
                            <span
                              style={{
                                fontSize: '12px',
                                color: '#9ca3af',
                                textDecoration: 'line-through',
                              }}
                            >
                              ₹{Number(p.regularPrice).toLocaleString('en-IN')}
                            </span>
                          )}
                          {discountPct > 0 && (
                            <span className="product-card-off">{discountPct}% OFF</span>
                          )}
                        </div>
                        {item.lineSavings > 0 && !disabledItem && (
                          <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                            You save ₹{item.lineSavings.toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div className="pdp-qty-stepper">
                          <button
                            type="button"
                            disabled={
                              disabledItem ||
                              updatingId === p._id ||
                              item.quantity <= 1
                            }
                            onClick={() => handleQuantityChange(p._id, 'decrement')}
                            aria-label="Decrease quantity"
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            disabled={
                              disabledItem ||
                              updatingId === p._id ||
                              item.quantity >= item.maxAllowed
                            }
                            onClick={() => handleQuantityChange(p._id, 'increment')}
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={updatingId === p._id}
                          onClick={() => handleRemoveItem(p._id)}
                          className="cat-action-btn delete"
                          title="Remove from cart"
                          aria-label="Remove from cart"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Order Summary */}
          <aside className="cart-summary-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800 }}>Order Summary</h2>
              <span className="items-count-pill">{cart.totalItems} Items</span>
            </div>

            {cart.totalDiscount > 0 && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: '10px',
                  backgroundColor: '#ecfdf5',
                  color: '#059669',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                🎉 You are saving ₹{cart.totalDiscount.toLocaleString('en-IN')} on this order!
              </div>
            )}

            <div className="cart-summary-row">
              <span>Subtotal ({cart.totalItems} items)</span>
              <strong>₹{cart.subtotalMrp.toLocaleString('en-IN')}</strong>
            </div>

            <div className="cart-summary-row">
              <span>Retail Hardware Discount</span>
              <strong style={{ color: '#059669' }}>
                −₹{cart.totalDiscount.toLocaleString('en-IN')}
              </strong>
            </div>

            <div className="cart-summary-row">
              <span>Specialized Armored Shipping</span>
              <strong style={{ color: '#059669' }}>FREE</strong>
            </div>

            <div className="cart-grand-total-row">
              <div>
                <strong style={{ fontSize: '15px' }}>Grand Total</strong>
                <div style={{ fontSize: '10px', color: '#9ca3af' }}>Inclusive of GST</div>
              </div>
              <span style={{ fontSize: '24px', fontWeight: 800, color: '#ff5722' }}>
                ₹{cart.subtotalSale.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="button"
              disabled={!cart.canCheckout}
              onClick={() => toast.success('Proceeding to Checkout (Module 18)')}
              className="btn-checkout-primary"
            >
              Proceed to Checkout <ArrowRight size={16} />
            </button>

            {/* Trust & Warranty Badges */}
            <div className="pdp-trust-strip" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="pdp-trust-card" style={{ flexDirection: 'column', textAlign: 'center' }}>
                <ShieldCheck size={15} color="#ff5722" />
                <span>100% Secure</span>
              </div>
              <div className="pdp-trust-card" style={{ flexDirection: 'column', textAlign: 'center' }}>
                <RotateCcw size={15} color="#ff5722" />
                <span>7-Day Swap</span>
              </div>
              <div className="pdp-trust-card" style={{ flexDirection: 'column', textAlign: 'center' }}>
                <Award size={15} color="#ff5722" />
                <span>OEM Warranty</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}