// CouponPickerModal & Trigger: Perforated Voucher Stub coupon browser, manual code applier, and trigger bar for Cart & Checkout

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Lock,
  Sparkles,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import TimelessLoader from '@/components/common/TimelessLoader';
import { formatDate, formatINR } from '@/utils/formatters';

const evaluateCouponForCart = (coupon, cart = {}) => {
  const subtotalSale = Number(cart?.subtotalSale || 0);
  const items = Array.isArray(cart?.items) ? cart.items : [];
  const availableItems = items.filter((item) => !item.isOutOfStock && item.isAvailable !== false);

  const hasProductScope =
    Array.isArray(coupon?.applicableProducts) && coupon.applicableProducts.length > 0;
  const hasCategoryScope =
    Array.isArray(coupon?.applicableCategories) && coupon.applicableCategories.length > 0;

  let eligibleSubtotal = subtotalSale;
  if (hasProductScope || hasCategoryScope) {
    eligibleSubtotal = availableItems.reduce((sum, item) => {
      const prodId = String(item.product?._id || '');
      const catId = String(item.product?.category?._id || item.product?.category || '');
      const matchesProduct =
        hasProductScope && coupon.applicableProducts.some((id) => String(id) === prodId);
      const matchesCategory =
        hasCategoryScope &&
        catId &&
        coupon.applicableCategories.some((id) => String(id) === catId);
      return matchesProduct || matchesCategory ? sum + (Number(item.lineSale) || 0) : sum;
    }, 0);

    if (eligibleSubtotal <= 0) {
      return {
        isEligible: false,
        savings: 0,
        lockReason: 'Not valid for items currently in cart',
      };
    }
  }

  const minOrder = Number(coupon?.minOrderAmount || 0);
  if (subtotalSale < minOrder) {
    const shortfall = Math.max(1, minOrder - subtotalSale);
    return {
      isEligible: false,
      savings: 0,
      lockReason: `Add ${formatINR(shortfall)} more to unlock (min. ${formatINR(minOrder)})`,
    };
  }

  const rawDiscount =
    coupon?.discountType === 'flat'
      ? Number(coupon?.discountValue) || 0
      : Math.round((eligibleSubtotal * (Number(coupon?.discountValue) || 0)) / 100);

  const cappedDiscount =
    coupon?.discountType !== 'flat' && Number(coupon?.maxDiscountAmount) > 0
      ? Math.min(rawDiscount, Number(coupon.maxDiscountAmount))
      : rawDiscount;

  const savings = Math.max(0, Math.min(cappedDiscount, eligibleSubtotal));

  return {
    isEligible: savings > 0,
    savings,
    lockReason: savings <= 0 ? 'No discount applicable on current items' : '',
  };
};

export function CouponSummaryTrigger({
  appliedCoupon,
  couponDiscount = 0,
  availableCount = 0,
  disabled = false,
  applying = false,
  onOpenModal,
  onRemoveCoupon,
}) {
  if (appliedCoupon) {
    return (
      <div className="mobifys-coupon-applied-bar">
        <div className="mobifys-coupon-applied-left">
          <div className="mobifys-coupon-applied-icon" aria-hidden="true">
            <CheckCircle2 size={16} />
          </div>
          <div className="mobifys-coupon-applied-copy">
            <div className="mobifys-coupon-applied-code-row">
              <strong>{appliedCoupon.code}</strong>
              <span className="mobifys-coupon-saved-pill">
                Saved {formatINR(couponDiscount)}
              </span>
            </div>
            <span className="mobifys-coupon-applied-title">
              {appliedCoupon.title || 'Promo coupon applied'}
            </span>
          </div>
        </div>

        <div className="mobifys-coupon-applied-actions">
          <button
            type="button"
            disabled={disabled || applying}
            onClick={onOpenModal}
            className="mobifys-coupon-change-btn"
          >
            Change
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={() => onRemoveCoupon?.()}
            aria-label="Remove applied coupon"
            title="Remove coupon"
            className="mobifys-coupon-remove-btn"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onOpenModal}
      className="mobifys-coupon-trigger"
    >
      <div className="mobifys-coupon-trigger-left">
        <span className="mobifys-coupon-trigger-icon" aria-hidden="true">
          <Ticket size={16} />
        </span>
        <div className="mobifys-coupon-trigger-copy">
          <strong>Apply Promo Coupon</strong>
          <span>
            {availableCount > 0
              ? `${availableCount} active ${availableCount === 1 ? 'offer' : 'offers'} available`
              : 'Enter or browse promo codes'}
          </span>
        </div>
      </div>

      <span className="mobifys-coupon-trigger-cta">
        <span>{availableCount > 0 ? 'View Offers' : 'Apply'}</span>
        <ChevronRight size={14} />
      </span>
    </button>
  );
}

export default function CouponPickerModal({
  isOpen,
  cart,
  availableCoupons = [],
  appliedCoupon,
  applyingCoupon = false,
  onApplyCoupon,
  onRemoveCoupon,
  onClose,
}) {
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !applyingCoupon) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, applyingCoupon, onClose]);

  const evaluatedCoupons = useMemo(() => {
    const list = availableCoupons.map((coupon) => ({
      coupon,
      ...evaluateCouponForCart(coupon, cart),
    }));
    list.sort((a, b) => {
      if (a.isEligible !== b.isEligible) return a.isEligible ? -1 : 1;
      return b.savings - a.savings;
    });
    return list;
  }, [availableCoupons, cart]);

  const bestCouponId = useMemo(() => {
    const best = evaluatedCoupons.find((entry) => entry.isEligible && entry.savings > 0);
    return best ? String(best.coupon._id || best.coupon.code) : '';
  }, [evaluatedCoupons]);

  if (!isOpen) return null;

  const subtotal = Number(cart?.subtotalSale || 0);
  const unlockedCount = evaluatedCoupons.filter((entry) => entry.isEligible).length;
  const appliedCodesSet = new Set(
    (
      Array.isArray(appliedCoupon?.codes) && appliedCoupon.codes.length > 0
        ? appliedCoupon.codes
        : String(appliedCoupon?.code || '')
            .split(/[,+]/)
            .map((c) => c.trim())
            .filter(Boolean)
    ).map((c) => c.toUpperCase())
  );
  const isWelcomeApplied = appliedCodesSet.has('WEL05');

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const clean = manualCode.trim().toUpperCase();
    if (!clean || applyingCoupon) return;
    onApplyCoupon(clean);
  };

  return (
    <div
      className="mobifys-coupon-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobifys-coupon-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !applyingCoupon) {
          onClose();
        }
      }}
    >
      <div className="mobifys-coupon-modal">
        <div className="mobifys-coupon-modal-head">
          <div className="mobifys-coupon-modal-title-group">
            <span className="mobifys-coupon-modal-badge" aria-hidden="true">
              <Ticket size={18} />
            </span>
            <div>
              <h2 id="mobifys-coupon-modal-title">Apply Promo &amp; Coupons</h2>
              <p>
                Subtotal <strong>{formatINR(subtotal)}</strong> • {unlockedCount} unlocked
              </p>
            </div>
          </div>

          <button
            type="button"
            className="mobifys-coupon-modal-close"
            onClick={onClose}
            disabled={applyingCoupon}
            aria-label="Close coupons modal"
          >
            <X size={15} />
          </button>
        </div>

        <div className="mobifys-coupon-modal-body">
          {/* Manual Promo Code Input */}
          <form onSubmit={handleManualSubmit} className="mobifys-coupon-manual-form">
            <div className="mobifys-coupon-manual-input-wrap">
              <Tag size={14} className="mobifys-coupon-manual-icon" />
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="Enter promo code (e.g. MOBI15)"
                aria-label="Enter promo coupon code"
                disabled={applyingCoupon}
              />
              {manualCode && !applyingCoupon && (
                <button
                  type="button"
                  onClick={() => setManualCode('')}
                  aria-label="Clear promo code"
                  className="mobifys-coupon-manual-clear"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={applyingCoupon || !manualCode.trim()}
              className="mobifys-coupon-manual-submit"
            >
              {applyingCoupon ? <TimelessLoader inline size="xs" tone="light" /> : 'Apply'}
            </button>
          </form>

          {/* Welcome stacking info */}
          {isWelcomeApplied && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: '10px',
                background: '#fff7ed',
                border: '1px solid #fed7aa',
                color: '#9a3412',
                fontSize: '12px',
                lineHeight: 1.45,
                marginBottom: '10px',
              }}
            >
              <strong>WEL05 (5% off)</strong> is active — you can stack 1 more promo coupon
              (combined discount capped at <strong>25%</strong> of product sale price).
            </div>
          )}

          {/* Perforated Voucher Stub List */}
          {evaluatedCoupons.length === 0 ? (
            <div className="mobifys-coupon-empty">
              <Ticket size={22} />
              <strong>No public coupons active right now</strong>
              <span>If you have a private promo code, enter it above.</span>
            </div>
          ) : (
            <div className="mobifys-coupon-stub-list">
              {evaluatedCoupons.map(({ coupon, isEligible, savings, lockReason }) => {
                const couponKey = String(coupon._id || coupon.code);
                const codeUpper = String(coupon.code || '').toUpperCase();
                const isApplied = appliedCodesSet.has(codeUpper);
                const isBest = isEligible && couponKey === bestCouponId && !isApplied;

                const discountHeadline =
                  coupon.discountType === 'flat'
                    ? `${formatINR(coupon.discountValue)} OFF`
                    : `${coupon.discountValue}% OFF`;

                return (
                  <div
                    key={couponKey}
                    className={`mobifys-coupon-stub ${
                      isApplied ? 'is-applied' : isEligible ? 'is-eligible' : 'is-locked'
                    }`}
                  >
                    <div className="mobifys-coupon-stub-rail" aria-hidden="true">
                      <span>{discountHeadline}</span>
                    </div>

                    <div className="mobifys-coupon-stub-main">
                      <div className="mobifys-coupon-stub-top">
                        <div className="mobifys-coupon-code-badges">
                          <span className="mobifys-coupon-code-pill">{coupon.code}</span>
                          {isBest && (
                            <span className="mobifys-coupon-best-pill">
                              <Sparkles size={10} /> Best
                            </span>
                          )}
                          {isApplied && (
                            <span className="mobifys-coupon-active-pill">
                              <CheckCircle2 size={10} /> Applied
                            </span>
                          )}
                        </div>

                        {isApplied ? (
                          <button
                            type="button"
                            disabled={applyingCoupon}
                            onClick={() => onRemoveCoupon(codeUpper)}
                            className="mobifys-coupon-stub-remove"
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!isEligible || applyingCoupon}
                            onClick={() => onApplyCoupon(coupon.code)}
                            className="mobifys-coupon-stub-apply"
                          >
                            {applyingCoupon ? 'Wait...' : 'Apply'}
                          </button>
                        )}
                      </div>

                      {coupon.title && (
                        <div className="mobifys-coupon-stub-title">{coupon.title}</div>
                      )}
                      {coupon.description && (
                        <p className="mobifys-coupon-stub-desc">{coupon.description}</p>
                      )}

                      <div className="mobifys-coupon-stub-foot">
                        {isEligible ? (
                          <span className="mobifys-coupon-savings-hint">
                            Save <strong>{formatINR(savings)}</strong>
                          </span>
                        ) : (
                          <span className="mobifys-coupon-lock-hint">
                            <Lock size={10} /> {lockReason}
                          </span>
                        )}

                        <div className="mobifys-coupon-meta-chips">
                          {Number(coupon.minOrderAmount) > 0 && (
                            <span>Min. {formatINR(coupon.minOrderAmount)}</span>
                          )}
                          {Number(coupon.maxDiscountAmount) > 0 &&
                            coupon.discountType === 'percentage' && (
                              <span>Max {formatINR(coupon.maxDiscountAmount)}</span>
                            )}
                          {coupon.expiresAt && (
                            <span>Till {formatDate(coupon.expiresAt)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
