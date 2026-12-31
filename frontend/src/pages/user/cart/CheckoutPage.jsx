// CheckoutPage: verify cart inventory, manage/select delivery address, and place COD orders

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowLeft,
  Banknote,
  ChevronRight,
  Edit3,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  CreditCard,
  Wallet
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setCartData } from '@/redux/slices/cartSlice';
import TimelessLoader from '@/components/common/TimelessLoader';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';
import { openRazorpayPayment, RAZORPAY_MAX_AMOUNT_INR } from '@/utils/razorpayCheckout';
import CouponPickerModal, { CouponSummaryTrigger } from './components/CouponPickerModal';
import './cartShared.css';

export default function CheckoutPage() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const location = useLocation();
  const initialCouponCode = location.state?.coupon?.code || '';
  const initialSelectedItemIds = Array.isArray(location.state?.selectedItemIds)
    ? location.state.selectedItemIds
    : null;

  const [loading, setLoading] = useState(true);
  const [verifiedData, setVerifiedData] = useState(null);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [settingDefaultId, setSettingDefaultId] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [walletBalance, setWalletBalance] = useState(0);
  const activeRef = useRef(true);
  const isRazorpayActiveRef = useRef(false);
  const currentCouponCodeRef = useRef(initialCouponCode);
  const userCancelledWelcomeRef = useRef(false);
  const selectedItemIdsRef = useRef(initialSelectedItemIds);

  const getNormalizedAppliedCodes = useCallback(() => {
    const raw =
      Array.isArray(verifiedData?.coupon?.codes) && verifiedData.coupon.codes.length > 0
        ? verifiedData.coupon.codes
        : String(verifiedData?.coupon?.code || currentCouponCodeRef.current || '')
            .split(/[,+]/)
            .map((c) => c.trim())
            .filter(Boolean);
    return Array.from(new Set(raw.map((c) => c.toUpperCase())));
  }, [verifiedData]);

  useEffect(() => {
    if (verifiedData?.coupon !== undefined) {
      const codes = Array.isArray(verifiedData?.coupon?.codes)
        ? verifiedData.coupon.codes
        : String(verifiedData?.coupon?.code || '')
            .split(/[,+]/)
            .map((c) => c.trim())
            .filter(Boolean);
      currentCouponCodeRef.current = codes.join(',');
    }
  }, [verifiedData?.coupon]);

  const revalidateCheckout = useCallback(
    ({ silent = false } = {}) => {
      if (isRazorpayActiveRef.current) return;
      const selectedPayload = Array.isArray(selectedItemIdsRef.current)
        ? { selectedItemIds: selectedItemIdsRef.current }
        : {};
      Promise.all([
        axiosInstance.post('/user/cart/validate-checkout', {
          couponCode: currentCouponCodeRef.current || '',
          ...selectedPayload,
        }),
        axiosInstance.get('/user/addresses'),
        axiosInstance.get('/user/coupons/available').catch(() => ({ data: { coupons: [] } })),
        axiosInstance.get('/user/wallet').catch(() => ({ data: { balance: 0 } })),
      ])
        .then(async ([checkoutRes, addrRes, couponRes, walletRes]) => {
          if (!activeRef.current || isRazorpayActiveRef.current) return;
          const couponsList = couponRes?.data?.coupons || [];
          let finalCheckoutData = checkoutRes.data;

          // Auto-apply WEL05 on first load if eligible and not manually cancelled
          const canAutoApplyWelcome =
            !currentCouponCodeRef.current &&
            !userCancelledWelcomeRef.current &&
            couponsList.some((c) => c.code === 'WEL05');

          if (canAutoApplyWelcome) {
            try {
              const { data: welValidated } = await axiosInstance.post(
                '/user/cart/validate-checkout',
                {
                  couponCode: 'WEL05',
                  ...selectedPayload,
                }
              );
              if (!activeRef.current) return;
              finalCheckoutData = welValidated;
              currentCouponCodeRef.current = welValidated?.coupon?.code || 'WEL05';
            } catch {
              // Ignore auto-apply failure if WEL05 cannot be applied to current items
            }
          }

          dispatch(setCartData(finalCheckoutData.fullCart || finalCheckoutData.cart));
          setVerifiedData(finalCheckoutData);
          setAvailableCoupons(couponsList);
          setWalletBalance(Number(walletRes?.data?.balance || 0));
          const list = addrRes.data.addresses || [];
          setAddresses(list);
          setSelectedAddressId((prev) => {
            if (prev && list.some((a) => a._id === prev)) return prev;
            const def = list.find((a) => a.isDefault) || list[0];
            return def?._id || '';
          });
          if (!silent) setLoading(false);
        })
        .catch((err) => {
          if (!activeRef.current || isRazorpayActiveRef.current) return;
          toast.error(
            err.response?.data?.message ||
              'Checkout blocked: please review unavailable or out-of-stock items in your cart.'
          );
          navigate('/cart', { replace: true });
        });
    },
    [dispatch, navigate]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    activeRef.current = true;
    currentCouponCodeRef.current = initialCouponCode;
    selectedItemIdsRef.current = initialSelectedItemIds;
    revalidateCheckout({ silent: false });

    return () => {
      activeRef.current = false;
    };
  }, [revalidateCheckout, initialCouponCode, initialSelectedItemIds]);

  useLiveCatalogRefresh(() => {
    if (isRazorpayActiveRef.current) return;
    revalidateCheckout({ silent: true });
  });

  const handleApplyCoupon = async (code) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return toast.error('Enter a coupon code');

    const currentCodes = getNormalizedAppliedCodes();
    let nextCodes;
    if (cleanCode === 'WEL05') {
      userCancelledWelcomeRef.current = false;
      const nonWelcome = currentCodes.find((c) => c !== 'WEL05');
      nextCodes = nonWelcome ? ['WEL05', nonWelcome] : ['WEL05'];
    } else if (currentCodes.includes('WEL05')) {
      nextCodes = ['WEL05', cleanCode];
    } else {
      nextCodes = [cleanCode];
    }
    const combinedCodeParam = nextCodes.join(',');

    const selectedPayload = Array.isArray(selectedItemIdsRef.current)
      ? { selectedItemIds: selectedItemIdsRef.current }
      : {};

    try {
      setApplyingCoupon(true);
      const { data: couponRes } = await axiosInstance.post('/user/coupons/apply', {
        code: combinedCodeParam,
        ...selectedPayload,
      });
      const { data: validated } = await axiosInstance.post('/user/cart/validate-checkout', {
        couponCode: combinedCodeParam,
        ...selectedPayload,
      });
      currentCouponCodeRef.current = combinedCodeParam;
      dispatch(setCartData(validated.fullCart || validated.cart));
      setVerifiedData(validated);
      setCouponModalOpen(false);
      toast.success(
        couponRes.isCappedAt25Percent
          ? 'Coupons applied (capped at 25% max discount on sale price)'
          : couponRes.message || 'Coupon applied'
      );
    } catch (err) {
      isRazorpayActiveRef.current = false;
      toast.error(err.response?.data?.message || 'Could not apply coupon');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = async (codeToRemove = null) => {
    const selectedPayload = Array.isArray(selectedItemIdsRef.current)
      ? { selectedItemIds: selectedItemIdsRef.current }
      : {};
    const currentCodes = getNormalizedAppliedCodes();
    const targetUpper =
      typeof codeToRemove === 'string' ? codeToRemove.trim().toUpperCase() : '';

    const nextCodes = targetUpper
      ? currentCodes.filter((c) => c !== targetUpper)
      : [];
    if (
      (targetUpper && targetUpper === 'WEL05') ||
      (!targetUpper && currentCodes.includes('WEL05'))
    ) {
      userCancelledWelcomeRef.current = true;
    }

    const nextCodeParam = nextCodes.join(',');
    currentCouponCodeRef.current = nextCodeParam;
    try {
      setApplyingCoupon(true);
      const { data: validated } = await axiosInstance.post('/user/cart/validate-checkout', {
        couponCode: nextCodeParam,
        ...selectedPayload,
      });
      dispatch(setCartData(validated.fullCart || validated.cart));
      setVerifiedData(validated);
      toast.success(targetUpper ? `${targetUpper} removed` : 'Coupon removed');
    } catch (err) {
      isRazorpayActiveRef.current = false;
      toast.error(err.response?.data?.message || 'Could not remove coupon');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleSetDefaultAddress = async (e, addrId) => {
    e.preventDefault();
    e.stopPropagation();
    if (settingDefaultId) return;

    try {
      setSettingDefaultId(addrId);
      await axiosInstance.put(`/user/addresses/${addrId}`, { isDefault: true });
      const { data } = await axiosInstance.get('/user/addresses');
      const list = data.addresses || [];
      setAddresses(list);
      setSelectedAddressId(addrId);
      window.dispatchEvent(new Event('addresses-updated'));
      toast.success('Default delivery address updated');
    } catch (err) {
      isRazorpayActiveRef.current = false;
      toast.error(err.response?.data?.message || 'Could not update default address');
    } finally {
      setSettingDefaultId('');
    }
  };

  const openRazorpayCheckout = (order, razorpayOrder) => {
    openRazorpayPayment({
      order,
      razorpayOrder,
      userEmail: user?.email || '',
      description: `Order ${order.orderNumber}`,
      onSdkMissing: (msg) => {
        isRazorpayActiveRef.current = false;
        toast.error(msg);
      },
      onVerified: (verifiedOrder) => {
        toast.success('Payment successful!');
        navigate(`/order-success/${order._id}`, {
          replace: true,
          state: { order: verifiedOrder },
        });
      },
      onFailed: (reason) => {
        toast.error(reason);
        navigate(`/payment-failed/${order._id}`, {
          replace: true,
          state: { order, reason },
        });
      },
      onDismiss: (reason) => {
        navigate(`/payment-failed/${order._id}`, {
          replace: true,
          state: { order, reason },
        });
      },
    });
  };

  const handlePlaceOrder = async () => {
    if (placingOrder) return;
    if (!selectedAddressId) {
      toast.error('Please select a delivery address');
      return;
    }
    if (!paymentMethod) {
      toast.error('Please select a payment method to continue');
      return;
    }
    const selectedPayload = Array.isArray(selectedItemIdsRef.current)
      ? { selectedItemIds: selectedItemIdsRef.current }
      : {};
    try {
      setPlacingOrder(true);
      if (paymentMethod === 'RAZORPAY') {
        isRazorpayActiveRef.current = true;
      }
      const { data } = await axiosInstance.post('/user/orders', {
        addressId: selectedAddressId,
        couponCode: currentCouponCodeRef.current || '',
        paymentMethod,
        ...selectedPayload,
      });
      if (data.cart) {
        dispatch(setCartData(data.cart));
      }

      if (paymentMethod === 'RAZORPAY' && data.razorpayOrder) {
        openRazorpayCheckout(data.order, data.razorpayOrder);
        return;
      }

      toast.success(data.message || 'Order placed successfully');
      navigate(`/order-success/${data.order._id}`, {
        replace: true,
        state: { order: data.order },
      });
    } catch (err) {
      isRazorpayActiveRef.current = false;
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

  if (loading || !verifiedData) {
    return (
      <div className="cart-page">
        <div className="cart-loading-card">
          <TimelessLoader section label="Verifying cart inventory and pricing..." />
        </div>
      </div>
    );
  }

  const {
    cart,
    coupon,
    couponDiscount = 0,
    referralDiscount = 0,
    taxAmount = 0,
    shippingFee = 0,
    finalTotal,
  } = verifiedData;

  const returnState = {
    returnTo: '/checkout',
    coupon: coupon ? { code: coupon.code } : undefined,
    selectedItemIds: initialSelectedItemIds || undefined,
  };

  return (
    <div className="cart-page">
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
          <div
            className="cart-address-banner"
            style={{ flexDirection: 'column', alignItems: 'stretch' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MapPin size={16} color="#ff5722" />
                <strong style={{ fontSize: '14px' }}>Select Delivery Address</strong>
              </div>
              <Link
                to="/profile/addresses/new"
                state={returnState}
                className="cart-address-edit-link"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <Plus size={13} /> Add Address
              </Link>
            </div>

            {addresses.length === 0 ? (
              <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '6px' }}>
                No saved addresses found. Add a delivery address before placing an order.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '8px', marginTop: '10px' }}>
                {addresses.map((addr) => {
                  const isSelected = selectedAddressId === addr._id;
                  return (
                    <label
                      key={addr._id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '12px',
                        borderRadius: '10px',
                        border: `1px solid ${isSelected ? '#ff5722' : '#e5e7eb'}`,
                        backgroundColor: isSelected ? '#fff7f2' : '#ffffff',
                        cursor: 'pointer',
                        fontSize: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <input
                          type="radio"
                          name="checkout-address"
                          checked={isSelected}
                          onChange={() => setSelectedAddressId(addr._id)}
                          style={{ marginTop: '3px', accentColor: '#ff5722' }}
                        />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong>{addr.recipientName || addr.label || 'Home'}</strong>
                            {addr.recipientName && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  textTransform: 'uppercase',
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  backgroundColor: '#f3f4f6',
                                  color: '#374151',
                                }}
                              >
                                {addr.label || 'Home'}
                              </span>
                            )}
                            {addr.isDefault && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  backgroundColor: '#ecfdf5',
                                  color: '#059669',
                                }}
                              >
                                Default
                              </span>
                            )}
                            {addr.phone && (
                              <span style={{ color: '#6b7280' }}>• {addr.phone}</span>
                            )}
                          </div>
                          <div style={{ color: '#4b5563', marginTop: '4px' }}>
                            {[addr.address, addr.street, addr.city, addr.state, addr.pin]
                              .filter(Boolean)
                              .join(', ')}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexShrink: 0,
                        }}
                      >
                        {!addr.isDefault && (
                          <button
                            type="button"
                            disabled={settingDefaultId === addr._id}
                            onClick={(e) => handleSetDefaultAddress(e, addr._id)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '11px',
                              fontWeight: 600,
                              color: '#374151',
                              background: '#f3f4f6',
                              border: '1px solid #e5e7eb',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              cursor: 'pointer',
                            }}
                          >
                            <Star size={11} />
                            {settingDefaultId === addr._id ? 'Saving...' : 'Set Default'}
                          </button>
                        )}
                        <Link
                          to={`/profile/addresses/edit/${addr._id}`}
                          state={returnState}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#ff5722',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            border: '1px solid #fed7aa',
                            background: '#fff',
                          }}
                        >
                          <Edit3 size={11} /> Edit
                        </Link>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

                    {/* Payment Method Selection */}
          <div
            className="cart-address-banner"
            style={{ flexDirection: 'column', alignItems: 'stretch', gap: '8px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Banknote size={16} color="#ff5722" />
              <strong style={{ fontSize: '14px' }}>Payment Method</strong>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: paymentMethod === 'COD' ? '1px solid #ff5722' : '1px solid #e5e7eb',
                backgroundColor: paymentMethod === 'COD' ? '#fff7f2' : '#ffffff',
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              <input
                type="radio"
                name="payment-method"
                checked={paymentMethod === 'COD'}
                onChange={() => setPaymentMethod('COD')}
                style={{ accentColor: '#ff5722' }}
              />
              <div>
                <strong>Cash on Delivery (COD)</strong>
                <div style={{ color: '#6b7280', fontSize: '11.5px', marginTop: '2px' }}>
                  Pay in cash or UPI upon delivery of your order.
                </div>
              </div>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: paymentMethod === 'RAZORPAY' ? '1px solid #ff5722' : '1px solid #e5e7eb',
                backgroundColor: paymentMethod === 'RAZORPAY' ? '#fff7f2' : '#ffffff',
                fontSize: '12.5px',
                cursor: Number(finalTotal || 0) > RAZORPAY_MAX_AMOUNT_INR ? 'not-allowed' : 'pointer',
                opacity: Number(finalTotal || 0) > RAZORPAY_MAX_AMOUNT_INR ? 0.6 : 1,
              }}
            >
              <input
                type="radio"
                name="payment-method"
                checked={paymentMethod === 'RAZORPAY'}
                disabled={Number(finalTotal || 0) > RAZORPAY_MAX_AMOUNT_INR}
                onChange={() => setPaymentMethod('RAZORPAY')}
                style={{ accentColor: '#ff5722' }}
              />
              <CreditCard size={16} color="#ff5722" />
              <div>
                <strong>Online Payment (Razorpay)</strong>
                <div style={{ color: '#6b7280', fontSize: '11.5px', marginTop: '2px' }}>
                  {Number(finalTotal || 0) > RAZORPAY_MAX_AMOUNT_INR
                    ? `Razorpay online payments are limited to ₹${RAZORPAY_MAX_AMOUNT_INR.toLocaleString('en-IN')} per order.`
                    : 'Pay securely via UPI, Cards, or Netbanking (Test Mode).'}
                </div>
              </div>
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: paymentMethod === 'WALLET' ? '1px solid #ff5722' : '1px solid #e5e7eb',
                backgroundColor: paymentMethod === 'WALLET' ? '#fff7f2' : '#ffffff',
                fontSize: '12.5px',
                cursor: walletBalance >= Number(finalTotal || 0) ? 'pointer' : 'not-allowed',
                opacity: walletBalance >= Number(finalTotal || 0) ? 1 : 0.6,
              }}
            >
              <input
                type="radio"
                name="payment-method"
                checked={paymentMethod === 'WALLET'}
                disabled={walletBalance < Number(finalTotal || 0)}
                onChange={() => setPaymentMethod('WALLET')}
                style={{ accentColor: '#ff5722' }}
              />
              <Wallet size={16} color="#ff5722" />
              <div>
                <strong>
                  Mobifys Wallet (Available: ₹{walletBalance.toLocaleString('en-IN')})
                </strong>
                <div style={{ color: '#6b7280', fontSize: '11.5px', marginTop: '2px' }}>
                  {walletBalance >= Number(finalTotal || 0)
                    ? 'Pay instantly using your wallet balance.'
                    : 'Insufficient wallet balance for this order.'}
                </div>
              </div>
            </label>
          </div>

          {/* Stock-Verified Cart Items List */}
          {cart.items.map((item) => (
            <div key={item._id || item.product._id} className="cart-item-card">
              <img
                src={item.image || item.product.images?.[0]}
                alt={item.product.name}
                className="cart-item-thumb"
              />
              <div className="cart-item-info">
                <div className="cart-item-top-row">
                  <span className="cart-item-category">
                    {item.product.category?.name || item.product.brand || 'ROBOTICS'}
                  </span>
                  <span className="cart-stock-badge success">
                    
                    Qty: {item.quantity}
                  </span>
                </div>
                <div className="cart-item-title">{item.product.name}</div>
                {(item.selectedColor || item.selectedTier || item.product.sku) && (
                  <div className="cart-item-variant">
                    {item.selectedColor && (
                      <div className="cart-item-variant-line">
                        <span className="cart-item-variant-label">Color:</span>{' '}
                        <span>{item.selectedColor}</span>
                      </div>
                    )}
                    {item.selectedTier && (
                      <div className="cart-item-variant-line">
                        <span className="cart-item-variant-label">Variant:</span>{' '}
                        <span>{item.selectedTier}</span>
                      </div>
                    )}
                    {item.product.sku && (
                      <div className="cart-item-variant-line">
                        <span className="cart-item-variant-label">SKU:</span>{' '}
                        <span>{item.product.sku}</span>
                      </div>
                    )}
                  </div>
                )}
                <div className="cart-item-price" style={{ display: 'flex', gap: '10px', alignItems: 'baseline' }}>
                  <span>₹{Number(item.lineSale).toLocaleString('en-IN')}</span>
                  <span style={{ fontSize: '11.5px', color: '#6b7280', fontWeight: 500 }}>
                    (₹{Number(item.product.salePrice).toLocaleString('en-IN')} × {item.quantity})
                  </span>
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

          <CouponSummaryTrigger
            appliedCoupon={coupon}
            couponDiscount={couponDiscount}
            availableCount={availableCoupons.length}
            disabled={placingOrder}
            applying={applyingCoupon}
            onOpenModal={() => setCouponModalOpen(true)}
            onRemoveCoupon={handleRemoveCoupon}
          />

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
            {referralDiscount > 0 && (
              <div className="cart-summary-row">
                <span>Referral Welcome Gift (First Order)</span>
                <strong className="cart-text-success">
                  −₹{referralDiscount.toLocaleString('en-IN')}
                </strong>
              </div>
            )}
            <div className="cart-summary-row">
              <span>Taxes (18% GST)</span>
              <strong className={taxAmount === 0 ? 'cart-text-success' : ''}>
                {taxAmount > 0 ? `₹${taxAmount.toLocaleString('en-IN')}` : 'Included'}
              </strong>
            </div>
            <div className="cart-summary-row">
              <span>Shipping</span>
              <strong className={shippingFee === 0 ? 'cart-text-success' : ''}>
                {shippingFee === 0 ? 'FREE' : `₹${shippingFee.toLocaleString('en-IN')}`}
              </strong>
            </div>
          </div>

          <div className="cart-grand-total-row">
            <div>
              <strong className="cart-grand-total-label">Payable Total</strong>
              <div className="cart-grand-total-note">
                {paymentMethod === 'COD'
                  ? 'Cash on Delivery'
                  : paymentMethod === 'RAZORPAY'
                    ? 'Online Payment'
                    : paymentMethod === 'WALLET'
                      ? 'Mobifys Wallet'
                      : 'Select Payment Method'}{' '}
                • Incl. 18% GST
              </div>
            </div>
            <span className="cart-grand-total-value">
              ₹{Number(finalTotal ?? cart.subtotalSale).toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="button"
            disabled={placingOrder}
            onClick={handlePlaceOrder}
            className="btn-checkout-primary"
          >
            <ShoppingBag size={15} />{' '}
            {placingOrder ? 'Placing Order...' : 'Place Order'}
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

          <div
            style={{
              paddingTop: '12px',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              fontSize: '12px',
              color: '#6b7280',
            }}
          >
            <ShieldCheck size={15} color="#10b981" style={{ flexShrink: 0 }} />
            <span>All cart items verified in stock and listed</span>
          </div>
        </aside>
      </div>

      <CouponPickerModal
        key={couponModalOpen ? 'checkout-coupon-open' : 'checkout-coupon-closed'}
        isOpen={couponModalOpen}
        cart={cart}
        availableCoupons={availableCoupons}
        appliedCoupon={coupon}
        applyingCoupon={applyingCoupon}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={handleRemoveCoupon}
        onClose={() => setCouponModalOpen(false)}
      />
    </div>
  );
}