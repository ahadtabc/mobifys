// Coupon Form Modal: Mobifys-styled modal with the 8 coupon fields (name, code, expiry, usage limit, min cart, discount type, value, max discount)

import { useRef } from 'react';
import { Ticket, X } from 'lucide-react';
import MobifysSelect from '@/components/common/MobifysSelect';
import MobifysDatePicker from '@/components/common/MobifysDatePicker';
import useFocusTrap from '@/hooks/useFocusTrap';
import '@/styles/adminConfirmModal.css';

export default function CouponFormModal({
  isOpen,
  editingCoupon,
  form,
  setForm,
  saving,
  onClear,
  onClose,
  onSubmit,
}) {
  const cardRef = useRef(null);
  useFocusTrap(cardRef, isOpen);

  if (!isOpen) return null;

  const isPercentage = form.discountType === 'percentage';

  return (
    <div
      className="block-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        ref={cardRef}
        onSubmit={onSubmit}
        className="block-modal-card coupon-modal-card"
        role="dialog"
        aria-modal="true"
        noValidate
      >
        <div className="coupon-modal-header">
          <div className="coupon-modal-title-wrap">
            <div className="coupon-modal-icon">
              <Ticket size={18} />
            </div>
            <div>
              <h2>{editingCoupon ? `Edit ${editingCoupon.code}` : 'Generate New Code'}</h2>
              <p className="coupon-modal-subtitle">
                Configure coupon code, expiry, usage limit, and discount rules
              </p>
            </div>
          </div>
          <button
            type="button"
            className="coupon-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <div className="coupon-form-grid">
          <div className="coupon-modal-fields-grid">
            <div className="coupon-modal-field">
              <label htmlFor="coupon-name">COUPON NAME</label>
              <input
                id="coupon-name"
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Festive Robotics Sale"
                maxLength={80}
                required
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="coupon-code">COUPON CODE</label>
              <input
                id="coupon-code"
                type="text"
                value={form.code}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                  }))
                }
                placeholder="e.g. MOBI2026"
                maxLength={24}
                required
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="coupon-expiry">EXPIRY DATE</label>
              <MobifysDatePicker
                id="coupon-expiry"
                value={form.expiresAt}
                onChange={(val) => setForm((prev) => ({ ...prev, expiresAt: val }))}
                placeholder="Select expiry date"
                variant="field"
                ariaLabel="Expiry date"
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="coupon-usage-limit">USAGE COUNT</label>
              <input
                id="coupon-usage-limit"
                type="number"
                min="0"
                step="1"
                value={form.usageLimit}
                onChange={(e) => setForm((prev) => ({ ...prev, usageLimit: e.target.value }))}
                placeholder="e.g. 100 (0 = unlimited)"
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="coupon-min-cart">MIN CART VALUE</label>
              <input
                id="coupon-min-cart"
                type="number"
                min="0"
                step="0.01"
                value={form.minOrderAmount}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, minOrderAmount: e.target.value }))
                }
                placeholder="e.g. 999 (0 = no min)"
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="coupon-discount-type">DISCOUNT TYPE</label>
              <MobifysSelect
                id="coupon-discount-type"
                value={form.discountType}
                menuInPortal
                onChange={(nextType) =>
                  setForm((prev) => ({
                    ...prev,
                    discountType: nextType,
                    maxDiscountAmount: nextType === 'flat' ? '' : prev.maxDiscountAmount,
                  }))
                }
                options={[
                  { value: 'percentage', label: 'Percentage' },
                  { value: 'flat', label: 'Flat Amount' },
                ]}
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="coupon-discount-value">
                {isPercentage ? 'PERCENTAGE (%)' : 'FLAT AMOUNT (₹)'}
              </label>
              <input
                id="coupon-discount-value"
                type="number"
                min="1"
                max={isPercentage ? 90 : undefined}
                step="1"
                value={form.discountValue}
                onChange={(e) => setForm((prev) => ({ ...prev, discountValue: e.target.value }))}
                placeholder={isPercentage ? 'e.g. 15' : 'e.g. 500'}
                required
              />
            </div>

            {isPercentage && (
              <div className="coupon-modal-field">
                <label htmlFor="coupon-max-discount">MAXIMUM DISCOUNT AMOUNT</label>
                <input
                  id="coupon-max-discount"
                  type="number"
                  min="0"
                  step="1"
                  value={form.maxDiscountAmount}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, maxDiscountAmount: e.target.value }))
                  }
                  placeholder="e.g. 1000 (0 = no cap)"
                />
              </div>
            )}
          </div>
        </div>

        <div className="block-modal-actions coupon-modal-footer">
          <button
            type="button"
            className="block-modal-cancel"
            onClick={editingCoupon ? onClose : onClear}
            disabled={saving}
          >
            {editingCoupon ? 'Cancel' : 'Clear'}
          </button>
          <button type="submit" className="block-modal-confirm coupon-modal-submit" disabled={saving}>
            {saving
              ? editingCoupon
                ? 'Updating...'
                : 'Adding...'
              : editingCoupon
                ? 'Update Coupon'
                : 'Add Coupon'}
          </button>
        </div>
      </form>
    </div>
  );
}
