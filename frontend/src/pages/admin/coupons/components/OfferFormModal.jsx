// Offer Form Modal: create product-specific or category-wide promotional offers

import { useMemo, useRef } from 'react';
import { Percent, X } from 'lucide-react';
import MobifysSelect from '@/components/common/MobifysSelect';
import MobifysDatePicker from '@/components/common/MobifysDatePicker';
import useFocusTrap from '@/hooks/useFocusTrap';
import '@/styles/adminConfirmModal.css';

export default function OfferFormModal({
  isOpen,
  form,
  setForm,
  products,
  categories,
  saving,
  onClear,
  onClose,
  onSubmit,
}) {
  const cardRef = useRef(null);
  useFocusTrap(cardRef, isOpen);

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p._id,
        label: p.sku ? `${p.name} (${p.sku})` : p.name,
      })),
    [products]
  );

  const categoryOptions = useMemo(
    () =>
      categories.map((c) => ({
        value: c._id,
        label: c.name,
      })),
    [categories]
  );

  if (!isOpen) return null;

  const isProduct = form.type === 'PRODUCT';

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
              <Percent size={18} />
            </div>
            <div>
              <h2>Create Promotional Offer</h2>
              <p className="coupon-modal-subtitle">
                Apply percentage discounts to a specific product or an entire category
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
              <label htmlFor="offer-title">OFFER TITLE</label>
              <input
                id="offer-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Summer Flagship Offer"
                maxLength={100}
                required
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="offer-type">OFFER TYPE</label>
              <MobifysSelect
                id="offer-type"
                value={form.type}
                menuInPortal
                onChange={(val) =>
                  setForm((prev) => ({
                    ...prev,
                    type: val,
                    productId: val === 'PRODUCT' ? prev.productId : '',
                    categoryId: val === 'CATEGORY' ? prev.categoryId : '',
                  }))
                }
                options={[
                  { value: 'PRODUCT', label: 'Product Offer' },
                  { value: 'CATEGORY', label: 'Category Offer' },
                ]}
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="offer-target">
                {isProduct ? 'SELECT PRODUCT' : 'SELECT CATEGORY'}
              </label>
              <MobifysSelect
                id="offer-target"
                value={isProduct ? form.productId : form.categoryId}
                menuInPortal
                onChange={(val) =>
                  setForm((prev) =>
                    isProduct ? { ...prev, productId: val } : { ...prev, categoryId: val }
                  )
                }
                placeholder={isProduct ? 'Choose a product...' : 'Choose a category...'}
                options={isProduct ? productOptions : categoryOptions}
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="offer-discount">DISCOUNT PERCENTAGE (1 - 90%)</label>
              <input
                id="offer-discount"
                type="number"
                min={1}
                max={90}
                value={form.discountPercentage}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, discountPercentage: e.target.value }))
                }
                placeholder="e.g. 20"
                required
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="offer-start">START DATE</label>
              <MobifysDatePicker
                id="offer-start"
                value={form.startDate}
                onChange={(val) => setForm((prev) => ({ ...prev, startDate: val }))}
                max={form.endDate || undefined}
                placeholder="Select start date"
                variant="field"
                required
                ariaLabel="Offer start date"
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="offer-end">END DATE</label>
              <MobifysDatePicker
                id="offer-end"
                value={form.endDate}
                onChange={(val) => setForm((prev) => ({ ...prev, endDate: val }))}
                min={form.startDate || undefined}
                placeholder="Select end date"
                variant="field"
                required
                ariaLabel="Offer end date"
              />
            </div>

            <div className="coupon-modal-field">
              <label htmlFor="offer-usage-limit">USAGE LIMIT (0 = UNLIMITED)</label>
              <input
                id="offer-usage-limit"
                type="number"
                min={0}
                value={form.usageLimit}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, usageLimit: e.target.value }))
                }
                placeholder="e.g. 100 (optional)"
              />
            </div>
          </div>
        </div>

        <div className="block-modal-actions coupon-modal-footer">
          <button
            type="button"
            className="block-modal-cancel"
            onClick={onClear}
            disabled={saving}
          >
            Reset
          </button>
          <button
            type="button"
            className="block-modal-cancel"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="block-modal-confirm coupon-modal-submit"
            disabled={saving}
          >
            {saving ? 'Creating...' : 'Create Offer'}
          </button>
        </div>
      </form>
    </div>
  );
}
