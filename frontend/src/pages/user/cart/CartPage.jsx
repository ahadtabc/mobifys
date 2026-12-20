// CartPage: orchestrates cart data loading, quantity updates, coupons, and checkout validation

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  AlertTriangle,
  Award,
  ChevronRight,
  MapPin,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setCartData } from '@/redux/slices/cartSlice';
import OrbitLoader from '@/components/common/OrbitLoader';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';
import CartItemCard from './components/CartItemCard';
import CartOrderSummary from './components/CartOrderSummary';
import CouponPickerModal from './components/CouponPickerModal';
import './cartShared.css';

export default function CartPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cart = useSelector((state) => state.cart);
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  const activeRef = useRef(true);
  const appliedCouponCodeRef = useRef('');

  useEffect(() => {
    appliedCouponCodeRef.current = appliedCoupon?.code || '';
  }, [appliedCoupon?.code]);

  const revalidateAppliedCoupon = useCallback(async (activeCode, nextCart) => {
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
  }, []);

  const loadCartState = useCallback(
    ({ silent = false } = {}) => {
      Promise.allSettled([
        axiosInstance.get('/user/cart'),
        axiosInstance.get('/user/addresses'),
        axiosInstance.get('/user/coupons/available'),
      ]).then(([cartRes, addrRes, couponRes]) => {
        if (!activeRef.current) return;
        if (cartRes.status === 'fulfilled') {
          const nextCart = cartRes.value.data.cart;
          dispatch(setCartData(nextCart));
          if (appliedCouponCodeRef.current) {
            revalidateAppliedCoupon(appliedCouponCodeRef.current, nextCart);
          }
        }
        if (addrRes.status === 'fulfilled') {
          const list = addrRes.value.data.addresses || [];
          setDefaultAddress(list.find((a) => a.isDefault) || list[0] || null);
        }
        if (couponRes.status === 'fulfilled') {
          setAvailableCoupons(couponRes.value.data.coupons || []);
        }
        if (!silent) setLoading(false);
      });
    },
    [dispatch, revalidateAppliedCoupon]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    activeRef.current = true;
    loadCartState({ silent: false });

    return () => {
      activeRef.current = false;
    };
  }, [loadCartState]);

  useLiveCatalogRefresh(() => loadCartState({ silent: true }));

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

  const handleApplyCoupon = async (code) => {
    const codeToApply = String(code || '').trim().toUpperCase();
    if (!codeToApply) return toast.error('Enter a coupon code');
    try {
      setApplyingCoupon(true);
      const { data } = await axiosInstance.post('/user/coupons/apply', {
        code: codeToApply,
      });
      setAppliedCoupon(data.coupon);
      setCouponDiscount(data.discountAmount || 0);
      setCouponModalOpen(false);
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
      if (refresh?.data?.cart) dispatch(setCartData(refresh.data.cart));
    } finally {
      setCheckingOut(false);
    }
  };

  const grandTotal = Math.max(0, (cart.subtotalSale || 0) - couponDiscount);

  if (loading) {
    return (
      <div className="cart-page">
        <div className="cart-loading-card">
          <OrbitLoader section label="Loading your shopping cart..." />
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <nav className="cart-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <strong>My Cart</strong>
      </nav>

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
          <div className="cart-items-col">
            <div className="cart-address-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
                <MapPin size={16} color="#ff5722" />
                <div>
                  {defaultAddress ? (
                    <>
                      <strong>
                        Deliver to:{' '}
                        {defaultAddress.recipientName ? `${defaultAddress.recipientName}, ` : ''}
                        {defaultAddress.city} {defaultAddress.pin}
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

            {cart.items.map((item) => (
              <CartItemCard
                key={item._id || item.product?._id}
                item={item}
                updatingId={updatingId}
                onQuantityChange={handleQuantityChange}
                onRemoveItem={handleRemoveItem}
              />
            ))}
          </div>

          <CartOrderSummary
            cart={cart}
            availableCoupons={availableCoupons}
            appliedCoupon={appliedCoupon}
            couponDiscount={couponDiscount}
            applyingCoupon={applyingCoupon}
            checkingOut={checkingOut}
            grandTotal={grandTotal}
            onOpenCouponModal={() => setCouponModalOpen(true)}
            onRemoveCoupon={handleRemoveCoupon}
            onProceedToCheckout={handleProceedToCheckout}
          />
        </div>
      )}

      <CouponPickerModal
        key={couponModalOpen ? 'cart-coupon-open' : 'cart-coupon-closed'}
        isOpen={couponModalOpen}
        cart={cart}
        availableCoupons={availableCoupons}
        appliedCoupon={appliedCoupon}
        applyingCoupon={applyingCoupon}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={handleRemoveCoupon}
        onClose={() => setCouponModalOpen(false)}
      />
    </div>
  );
}
