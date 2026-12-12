// CartPage: display cart items, coupons, and checkout summary
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronRight,
  MapPin,
  Trash2,
  AlertTriangle,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Truck,
  RotateCcw,
  Award,
  Ticket,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setCartData } from '@/redux/slices/cartSlice';
import './cartShared.css';

export default function CartPage() {
  // --- State ---
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cart = useSelector((state) => state.cart);
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  // --- Effects ---
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    let active = true;
    Promise.allSettled([
      axiosInstance.get('/user/cart'),
      axiosInstance.get('/user/addresses'),
      axiosInstance.get('/user/coupons/available'),
    ]).then(([cartRes, addrRes, couponRes]) => {
      if (!active) return;
      if (cartRes.status === 'fulfilled') {
        dispatch(setCartData(cartRes.value.data.cart));
      }
      if (addrRes.status === 'fulfilled') {
        const list = addrRes.value.data.addresses || [];
        setDefaultAddress(list.find((a) => a.isDefault) || list[0] || null);
      }
      if (couponRes.status === 'fulfilled') {
        setAvailableCoupons(couponRes.value.data.coupons || []);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [dispatch]);

  // --- Handlers ---
  const revalidateAppliedCoupon = async (activeCode, nextCart) => {
    if (!activeCode) return;
    if (!nextCart?.items?.length || (nextCart.subtotalSale || 0) <= 0) {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      return;
    }
    try {
      const { data } = await axiosInstance.post('/user/coupons/apply', {
        code: activeCode,
      });
      setAppliedCoupon(data.coupon);
      setCouponDiscount(data.discountAmount || 0);
    } catch {
      setAppliedCoupon(null);
      setCouponDiscount(0);
    }
  };

  const handleQuantityChange = async (item, action) => {
    const productId = item?.product?._id;
    if (!productId) return;

    if (action === 'increment') {
      const stock = Number(item.product?.stock ?? 0);
      const maxOrder = Number(item.product?.maxOrderQuantity || 5);
      const maxAllowed = Number(item.maxAllowed || Math.max(1, Math.min(stock || 1, maxOrder)));

      if (item.quantity >= maxAllowed) {
        if (stock <= item.quantity || stock < maxOrder) {
          toast.error(
            `Stock limit reached! Only ${stock} unit${stock === 1 ? '' : 's'} available in stock.`,
            { id: `cart-limit-${productId}` }
          );
        } else {
          toast.error(
            `Maximum ${maxOrder} unit${maxOrder === 1 ? '' : 's'} allowed per order.`,
            { id: `cart-limit-${productId}` }
          );
        }
        return;
      }
    }

    try {
      setUpdatingId(productId);
      const { data } = await axiosInstance.patch('/user/cart/update', {
        productId,
        action,
      });
      dispatch(setCartData(data.cart));
      await revalidateAppliedCoupon(appliedCoupon?.code, data.cart);

      if (action === 'increment') {
        const updatedItem = data.cart?.items?.find(
          (entry) => String(entry.product?._id) === String(productId)
        );
        const updatedStock = Number(updatedItem?.product?.stock ?? 0);
        const updatedMaxOrder = Number(updatedItem?.product?.maxOrderQuantity || 5);
        if (updatedItem && updatedItem.quantity >= updatedStock) {
          toast(
            `You have reached the available stock limit (${updatedStock} unit${
              updatedStock === 1 ? '' : 's'
            }).`,
            { icon: '⚠️', id: `cart-limit-reached-${productId}` }
          );
        } else if (updatedItem && updatedItem.quantity >= updatedMaxOrder) {
          toast(
            `You have reached the maximum order limit (${updatedMaxOrder} units).`,
            { icon: '⚠️', id: `cart-limit-reached-${productId}` }
          );
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update quantity');
      const refresh = await axiosInstance.get('/user/cart').catch(() => null);
      if (refresh?.data?.cart) {
        dispatch(setCartData(refresh.data.cart));
        await revalidateAppliedCoupon(appliedCoupon?.code, refresh.data.cart);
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
      await revalidateAppliedCoupon(appliedCoupon?.code, data.cart);
      toast.success(data.message || 'Item removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove item');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleApplyCoupon = async (codeOverride = '') => {
    const codeToApply = String(codeOverride || couponInput).trim().toUpperCase();
    if (!codeToApply) {
      toast.error('Enter a coupon code');
      return;
    }
    try {
      setApplyingCoupon(true);
      const { data } = await axiosInstance.post('/user/coupons/apply', {
        code: codeToApply,
      });
      setAppliedCoupon(data.coupon);
      setCouponDiscount(data.discountAmount || 0);
      setCouponInput(data.coupon.code);
      toast.success(data.message || 'Coupon applied');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not apply coupon');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setCouponInput('');
    toast.success('Coupon removed');
  };

  const handleProceedToCheckout = async () => {
    if (!cart.canCheckout || checkingOut) return;
    try {
      setCheckingOut(true);
      const { data } = await axiosInstance.post('/user/cart/validate-checkout', {
        couponCode: appliedCoupon?.code || '',
      });
      dispatch(setCartData(data.cart));
      navigate('/checkout', {
        state: {
          coupon: data.coupon || null,
          couponDiscount: data.couponDiscount || 0,
          finalTotal: data.finalTotal ?? data.cart.subtotalSale,
        },
      });
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          'Unable to proceed to checkout. Please review your cart.'
      );
      const refresh = await axiosInstance.get('/user/cart').catch(() => null);
      if (refresh?.data?.cart) {
        dispatch(setCartData(refresh.data.cart));
      }
    } finally {
      setCheckingOut(false);
    }
  };

  const grandTotal = Math.max(0, (cart.subtotalSale || 0) - couponDiscount);

  // --- Render ---
  if (loading) {
    return (
      <div className="cart-page">
        <p style={{ fontSize: '13px', color: '#6b7280' }}>Loading your shopping cart...</p>
      </div>
    );
  }

  return (
    <div className="cart-page">
      {/* Breadcrumb */}
      <nav className="cart-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <strong>My Cart</strong>
      </nav>

      {/* Header */}
      <div className="cart-header-row">
        <div className="cart-title-stack">
          <h1>Shopping Cart</h1>
          <div className="cart-trust-strip" aria-label="Order guarantees">
            <div className="cart-trust-item">
              <span className="cart-trust-icon" aria-hidden="true">
                <ShieldCheck size={13} />
              </span>
              <span className="cart-trust-label">100% OEM</span>
            </div>
            <div className="cart-trust-item">
              <span className="cart-trust-icon" aria-hidden="true">
                <Truck size={13} />
              </span>
              <span className="cart-trust-label">Insured Cargo</span>
            </div>
            <div className="cart-trust-item">
              <span className="cart-trust-icon" aria-hidden="true">
                <RotateCcw size={13} />
              </span>
              <span className="cart-trust-label">7-Day Swap</span>
            </div>
            <div className="cart-trust-item">
              <span className="cart-trust-icon" aria-hidden="true">
                <Award size={13} />
              </span>
              <span className="cart-trust-label">1-Yr Warranty</span>
            </div>
          </div>
        </div>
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

      {/* Cart Content */}
      {cart.items.length === 0 ? (
        <div className="cart-empty-card">
          <div className="cart-empty-icon">
            <ShoppingBag size={26} />
          </div>
          <h2>Your cart is empty</h2>
          <p>
            Explore our autonomous robotics catalog and add hardware units to get started.
          </p>
          <Link to="/products" className="btn-cart-browse">
            Browse Robotics Catalog
          </Link>
        </div>
      ) : (
        <div className="cart-layout-grid">
          {/* Cart Items */}
          <div className="cart-items-col">
            {/* Delivery Address */}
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

            {cart.hasUnavailableItems && (
              <div className="cart-warning-banner">
                <AlertTriangle size={18} />
                <span>
                  One or more items in your cart are out of stock, exceed available stock, or are
                  no longer available. Remove or adjust them to proceed to checkout.
                </span>
              </div>
            )}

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
                  className={`cart-item-card ${disabledItem || item.exceedsStock || item.exceedsMaxLimit ? 'is-unavailable' : ''}`}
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
                      ) : item.exceedsMaxLimit ? (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#dc2626' }}>
                          • Max {p.maxOrderQuantity || 5} allowed per order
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
                            <span className="cart-item-off">{discountPct}% OFF</span>
                          )}
                        </div>
                        {item.lineSavings > 0 && !disabledItem && (
                          <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                            You save ₹{item.lineSavings.toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>

                      <div className="cart-item-actions">
                        <div className="cart-qty-stepper">
                          <button
                            type="button"
                            disabled={
                              disabledItem ||
                              updatingId === p._id ||
                              item.quantity <= 1
                            }
                            onClick={() => handleQuantityChange(item, 'decrement')}
                            aria-label="Decrease quantity"
                          >
                            −
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            disabled={disabledItem || updatingId === p._id}
                            onClick={() => handleQuantityChange(item, 'increment')}
                            aria-label="Increase quantity"
                            style={
                              item.quantity >= item.maxAllowed
                                ? { opacity: 0.55 }
                                : undefined
                            }
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={updatingId === p._id}
                          onClick={() => handleRemoveItem(p._id)}
                          className="cart-remove-btn"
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

          {/* Order Summary */}
          <aside className="cart-summary-card">
            <div className="cart-summary-header">
              <h2>Order Summary</h2>
              <span className="cart-items-count-pill">{cart.totalItems} Items</span>
            </div>

            {/* Coupon */}
            <div className="cart-coupon-box">
              <div className="cart-coupon-label">
                <Ticket size={14} color="#ff5722" />
                <span>Apply Promo Coupon</span>
              </div>

              {appliedCoupon ? (
                <div className="cart-applied-coupon-pill">
                  <div>
                    <strong>{appliedCoupon.code}</strong>
                    <span>
                      Saved ₹{couponDiscount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    aria-label="Remove applied coupon"
                    title="Remove coupon"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleApplyCoupon();
                  }}
                  className="cart-coupon-form"
                >
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    aria-label="Coupon code"
                    disabled={!cart.canCheckout || applyingCoupon}
                  />
                  <button
                    type="submit"
                    disabled={!cart.canCheckout || applyingCoupon || !couponInput.trim()}
                  >
                    {applyingCoupon ? 'Applying...' : 'Apply'}
                  </button>
                </form>
              )}

              {!appliedCoupon && availableCoupons.length > 0 && (
                <div className="cart-coupon-chips">
                  {availableCoupons.slice(0, 3).map((c) => (
                    <button
                      key={c._id || c.code}
                      type="button"
                      disabled={!cart.canCheckout || applyingCoupon}
                      onClick={() => handleApplyCoupon(c.code)}
                      className="cart-coupon-chip"
                      title={c.title}
                    >
                      {c.code}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {(cart.totalDiscount + couponDiscount) > 0 && (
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
                🎉 You are saving ₹{(cart.totalDiscount + couponDiscount).toLocaleString('en-IN')} on this order!
              </div>
            )}

            {/* Price Breakdown */}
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

            {couponDiscount > 0 && (
              <div className="cart-summary-row">
                <span>Coupon Discount ({appliedCoupon?.code})</span>
                <strong style={{ color: '#059669' }}>
                  −₹{couponDiscount.toLocaleString('en-IN')}
                </strong>
              </div>
            )}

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
                ₹{grandTotal.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="button"
              disabled={!cart.canCheckout || checkingOut}
              onClick={handleProceedToCheckout}
              className="btn-checkout-primary"
            >
              {checkingOut ? 'Verifying Stock...' : 'Proceed to Checkout'}{' '}
              <ArrowRight size={16} />
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
