// CartPage: orchestrates cart data loading, quantity updates, coupons, and checkout validation

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  MapPin,
  Minus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setCartData } from '@/redux/slices/cartSlice';
import TimelessLoader from '@/components/common/TimelessLoader';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';
import CartItemCard from './components/CartItemCard';
import CartOrderSummary from './components/CartOrderSummary';
import CartTrustStrip from './components/CartTrustStrip';
import CouponPickerModal from './components/CouponPickerModal';
import './cartShared.css';

export default function CartPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cart = useSelector((state) => state.cart);
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [updatingSelection, setUpdatingSelection] = useState(false);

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
    const nextSelected = (nextCart?.items || []).filter(
      (item) => item.isSelected !== false
    );
    const nextSelectedSale = nextSelected.reduce(
      (sum, item) => (item.isOutOfStock ? sum : sum + (Number(item.lineSale) || 0)),
      0
    );
    if (!nextSelected.length || nextSelectedSale <= 0) {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      return;
    }
    try {
      const { data } = await axiosInstance.post('/user/coupons/apply', {
        code: activeCode,
        selectedItemIds: nextSelected.map((item) => item._id).filter(Boolean),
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
    const itemId = item?._id;
    const productId = item?.product?._id;
    const itemKey = itemId || productId;
    if (!itemKey) return;

    if (action === 'increment') {
      const stock = Number(item.product?.stock ?? 0);
      const maxOrder = Number(item.product?.maxOrderQuantity || 5);
      const maxAllowed = Number(item.maxAllowed || Math.max(1, Math.min(stock || 1, maxOrder)));

      if (item.quantity >= maxAllowed) {
        if (stock <= item.quantity || stock < maxOrder) {
          toast.error(
            `Stock limit reached! Only ${stock} unit${stock === 1 ? '' : 's'} available in stock.`,
            { id: `cart-limit-${itemKey}` }
          );
        } else {
          toast.error(
            `Maximum ${maxOrder} unit${maxOrder === 1 ? '' : 's'} allowed per order.`,
            { id: `cart-limit-${itemKey}` }
          );
        }
        return;
      }
    }

    try {
      setUpdatingId(itemKey);
      const { data } = await axiosInstance.patch('/user/cart/update', {
        itemId,
        productId,
        action,
      });
      dispatch(setCartData(data.cart));
      await revalidateAppliedCoupon(appliedCoupon?.code, data.cart);

      if (action === 'increment') {
        const updatedItem = data.cart?.items?.find((entry) =>
          itemId
            ? String(entry._id) === String(itemId)
            : String(entry.product?._id) === String(productId)
        );
        const updatedStock = Number(updatedItem?.product?.stock ?? 0);
        const updatedMaxOrder = Number(updatedItem?.product?.maxOrderQuantity || 5);
        if (updatedItem && updatedItem.quantity >= updatedStock) {
          toast(
            `You have reached the available stock limit (${updatedStock} unit${
              updatedStock === 1 ? '' : 's'
            }).`,
            { icon: '⚠️', id: `cart-limit-reached-${itemKey}` }
          );
        } else if (updatedItem && updatedItem.quantity >= updatedMaxOrder) {
          toast(
            `You have reached the maximum order limit (${updatedMaxOrder} units).`,
            { icon: '⚠️', id: `cart-limit-reached-${itemKey}` }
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

  const handleRemoveItem = async (itemOrId) => {
    const itemId = typeof itemOrId === 'object' ? itemOrId?._id : null;
    const productId = typeof itemOrId === 'object' ? itemOrId?.product?._id : itemOrId;
    const targetKey = itemId || productId;
    if (!targetKey) return;

    try {
      setUpdatingId(targetKey);
      const endpoint = itemId
        ? `/user/cart/remove-item/${itemId}`
        : `/user/cart/remove/${productId}`;
      const { data } = await axiosInstance.delete(endpoint);
      dispatch(setCartData(data.cart));
      await revalidateAppliedCoupon(appliedCoupon?.code, data.cart);
      toast.success(data.message || 'Item removed');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove item');
    } finally {
      setUpdatingId(null);
    }
  };

  const selectedSummary = useMemo(() => {
    const allItems = Array.isArray(cart.items) ? cart.items : [];
    const selectedItems = allItems.filter((item) => item.isSelected !== false);

    let totalItems = 0;
    let subtotalMrp = 0;
    let subtotalSale = 0;
    let hasUnavailableItems = false;

    for (const item of selectedItems) {
      if (item.isOutOfStock || item.exceedsStock || item.exceedsMaxLimit) {
        hasUnavailableItems = true;
      }
      totalItems += Number(item.quantity) || 1;
      if (!item.isOutOfStock) {
        subtotalMrp += Number(item.lineMrp) || 0;
        subtotalSale += Number(item.lineSale) || 0;
      }
    }

    const totalDiscount = Math.max(0, subtotalMrp - subtotalSale);
    const canCheckout = selectedItems.length > 0 && !hasUnavailableItems;

    return {
      items: selectedItems,
      selectedLineCount: selectedItems.length,
      totalItems,
      subtotalMrp,
      subtotalSale,
      totalDiscount,
      hasUnavailableItems,
      canCheckout,
    };
  }, [cart.items]);

  const allSelected =
    cart.items.length > 0 && selectedSummary.selectedLineCount === cart.items.length;
  const isPartialSelection =
    selectedSummary.selectedLineCount > 0 &&
    selectedSummary.selectedLineCount < cart.items.length;

  const handleToggleSelectItem = async (item) => {
    if (!item?._id || updatingSelection) return;
    const nextSelected = item.isSelected === false;
    const prevItems = cart.items;
    const optimisticCart = {
      ...cart,
      items: prevItems.map((entry) =>
        String(entry._id) === String(item._id)
          ? { ...entry, isSelected: nextSelected }
          : entry
      ),
    };
    dispatch(setCartData(optimisticCart));

    try {
      setUpdatingSelection(true);
      const { data } = await axiosInstance.patch('/user/cart/selection', {
        itemId: item._id,
        selected: nextSelected,
      });
      dispatch(setCartData(data.cart));
      await revalidateAppliedCoupon(appliedCoupon?.code, data.cart);
    } catch (err) {
      dispatch(setCartData({ ...cart, items: prevItems }));
      toast.error(err.response?.data?.message || 'Could not update item selection');
    } finally {
      setUpdatingSelection(false);
    }
  };

  const handleToggleSelectAll = async () => {
    if (!cart.items.length || updatingSelection) return;
    const nextSelectAll = !allSelected;
    const prevItems = cart.items;
    const optimisticCart = {
      ...cart,
      items: prevItems.map((entry) => ({ ...entry, isSelected: nextSelectAll })),
    };
    dispatch(setCartData(optimisticCart));

    try {
      setUpdatingSelection(true);
      const { data } = await axiosInstance.patch('/user/cart/selection', {
        selectAll: nextSelectAll,
      });
      dispatch(setCartData(data.cart));
      await revalidateAppliedCoupon(appliedCoupon?.code, data.cart);
    } catch (err) {
      dispatch(setCartData({ ...cart, items: prevItems }));
      toast.error(err.response?.data?.message || 'Could not update cart selection');
    } finally {
      setUpdatingSelection(false);
    }
  };

  const handleRemoveSelected = async () => {
    if (selectedSummary.selectedLineCount === 0 || updatingSelection) return;
    const targetIds = selectedSummary.items.map((item) => item._id).filter(Boolean);
    if (!targetIds.length) return;

    try {
      setUpdatingSelection(true);
      const { data } = await axiosInstance.delete('/user/cart/remove-selected', {
        data: { itemIds: targetIds },
      });
      dispatch(setCartData(data.cart));
      await revalidateAppliedCoupon(appliedCoupon?.code, data.cart);
      toast.success(
        `Removed ${targetIds.length} selected ${targetIds.length === 1 ? 'item' : 'items'}`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not remove selected items');
    } finally {
      setUpdatingSelection(false);
    }
  };

  const handleApplyCoupon = async (code) => {
    const codeToApply = String(code || '').trim().toUpperCase();
    if (!codeToApply) return toast.error('Enter a coupon code');
    try {
      setApplyingCoupon(true);
      const { data } = await axiosInstance.post('/user/coupons/apply', {
        code: codeToApply,
        selectedItemIds: selectedSummary.items.map((item) => item._id).filter(Boolean),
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
    if (!selectedSummary.canCheckout || checkingOut) return;
    const selectedItemIds = selectedSummary.items
      .map((item) => item._id)
      .filter(Boolean);
    try {
      setCheckingOut(true);
      const { data } = await axiosInstance.post('/user/cart/validate-checkout', {
        couponCode: appliedCoupon?.code || '',
        selectedItemIds,
      });
      dispatch(setCartData(data.fullCart || data.cart));
      navigate('/checkout', {
        state: {
          coupon: data.coupon || null,
          couponDiscount: data.couponDiscount || 0,
          finalTotal: data.finalTotal ?? data.cart.subtotalSale,
          selectedItemIds,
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

  const grandTotal = Math.max(0, (selectedSummary.subtotalSale || 0) - couponDiscount);

  if (loading) {
    return (
      <div className="cart-page">
        <div className="cart-loading-card">
          <TimelessLoader section label="Loading your shopping cart..." />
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
          <CartTrustStrip />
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

            <div className="cart-selection-bar">
              <label className="cart-select-all-label">
                <span className="cart-checkbox-wrap">
                  <input
                    type="checkbox"
                    className="cart-checkbox-native"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = isPartialSelection;
                    }}
                    disabled={updatingSelection}
                    onChange={handleToggleSelectAll}
                    aria-label="Select all cart items"
                  />
                  <span
                    className={`cart-checkbox-box ${
                      allSelected
                        ? 'is-checked'
                        : isPartialSelection
                          ? 'is-indeterminate'
                          : ''
                    }`}
                    aria-hidden="true"
                  >
                    {allSelected ? (
                      <Check size={12} strokeWidth={3} />
                    ) : isPartialSelection ? (
                      <Minus size={12} strokeWidth={3} />
                    ) : null}
                  </span>
                </span>
                <span className="cart-select-all-text">
                  Select All ({selectedSummary.selectedLineCount}/{cart.items.length})
                </span>
              </label>

              {selectedSummary.selectedLineCount > 0 && (
                <button
                  type="button"
                  disabled={updatingSelection}
                  onClick={handleRemoveSelected}
                  className="cart-remove-selected-btn"
                >
                  <Trash2 size={13} /> Remove Selected
                </button>
              )}
            </div>

            {selectedSummary.hasUnavailableItems && (
              <div className="cart-warning-banner">
                <AlertTriangle size={18} />
                <span>
                  One or more selected items are out of stock, exceed available stock, or are no
                  longer available. Unselect or remove them to proceed to checkout.
                </span>
              </div>
            )}

            {cart.items.map((item) => (
              <CartItemCard
                key={item._id || item.product?._id}
                item={item}
                updatingId={updatingId}
                selectionDisabled={updatingSelection}
                onToggleSelect={handleToggleSelectItem}
                onQuantityChange={handleQuantityChange}
                onRemoveItem={handleRemoveItem}
              />
            ))}
          </div>

          <CartOrderSummary
            cart={selectedSummary}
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
        cart={selectedSummary}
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
