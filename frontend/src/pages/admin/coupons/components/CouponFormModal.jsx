// Coupon Form Modal: create/edit promotional coupons with category & product scope picker

import { useRef } from 'react';
import { Check, Layers, Package, Search, Ticket, X } from 'lucide-react';
import MobifysSelect from '@/components/common/MobifysSelect';
import useFocusTrap from '@/hooks/useFocusTrap';

function ScopeMultiPicker({
  items,
  selectedIds,
  lookupMap,
  onToggle,
  onRemove,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  emptyMessage,
  renderMeta,
  showThumb = false,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {selectedIds.length > 0 && (
        <div className="coupon-selected-chips">
          {selectedIds.map((id) => {
            const item = lookupMap.get(id);
            const label = item?.name || id;
            return (
              <span key={id} className="coupon-chip">
                <span className="coupon-chip-label" title={label}>
                  {label}
                </span>
                <button
                  type="button"
                  className="coupon-chip-remove"
                  onClick={() => onRemove(id)}
                  aria-label={`Remove ${label}`}
                >
                  <X size={11} />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="coupon-picker-search">
        <Search className="coupon-picker-search-icon" size={14} />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
        />
        {searchValue && (
          <button
            type="button"
            className="coupon-picker-clear"
            onClick={() => onSearchChange('')}
            aria-label="Clear filter"
          >
            <X size={12} />
          </button>
        )}
      </div>

      <div className="coupon-picker-list">
        {items.length === 0 ? (
          <div className="coupon-picker-empty">{emptyMessage}</div>
        ) : (
          items.map((item) => {
            const id = String(item._id);
            const isSelected = selectedIds.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggle(id)}
                className={`coupon-picker-row ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="coupon-picker-row-main">
                  <span className="coupon-picker-check" aria-hidden="true">
                    {isSelected && <Check size={12} />}
                  </span>
                  {showThumb && item.images?.[0] && (
                    <img
                      src={item.images[0]}
                      alt={item.name}
                      className="coupon-picker-thumb"
                    />
                  )}
                  <div className="coupon-picker-copy">
                    <span className="coupon-picker-name">{item.name}</span>
                    {item.sku && (
                      <span className="coupon-picker-sub">
                        {item.sku}
                        {item.category?.name ? ` • ${item.category.name}` : ''}
                      </span>
                    )}
                  </div>
                </div>
                <span className="coupon-picker-meta">{renderMeta(item)}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function CouponFormModal({
  isOpen,
  editingCoupon,
  form,
  setForm,
  saving,
  scopeTab,
  setScopeTab,
  totalSelectedScope,
  filteredCategories,
  categoryLookup,
  categorySearch,
  setCategorySearch,
  filteredProducts,
  allKnownProducts,
  productSearch,
  setProductSearch,
  toggleScopeId,
  onClose,
  onSubmit,
}) {
  const cardRef = useRef(null);
  useFocusTrap(cardRef, isOpen);

  if (!isOpen) return null;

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
      >
        <div className="coupon-modal-header">
          <div className="coupon-modal-title-wrap">
            <div className="coupon-modal-icon">
              <Ticket size={18} />
            </div>
            <div>
              <h2>{editingCoupon ? `Edit ${editingCoupon.code}` : 'Create Promo Coupon'}</h2>
              <p className="coupon-modal-subtitle">
                Configure discount rules and target categories or specific products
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
          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="coupon-code">Coupon Code *</label>
              <input
                id="coupon-code"
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="Enter coupon code"
                className="cat-input"
              />
            </div>
            <div className="cat-field">
              <label htmlFor="coupon-type">Discount Type</label>
              <MobifysSelect
                id="coupon-type"
                variant="field"
                value={form.discountType}
                onChange={(val) => setForm({ ...form, discountType: val })}
                options={[
                  { value: 'percentage', label: 'Percentage (%)' },
                  { value: 'flat', label: 'Flat Amount (₹)' },
                ]}
              />
            </div>
          </div>

          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="coupon-title">Offer Title *</label>
              <input
                id="coupon-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Enter offer title"
                className="cat-input"
              />
            </div>
            <div className="cat-field">
              <label htmlFor="coupon-desc">Description (Optional)</label>
              <input
                id="coupon-desc"
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Enter offer subtitle or condition"
                className="cat-input"
              />
            </div>
          </div>

          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="coupon-val">
                {form.discountType === 'flat' ? 'Discount (₹) *' : 'Discount (%) *'}
              </label>
              <input
                id="coupon-val"
                type="number"
                min="1"
                max={form.discountType === 'percentage' ? 90 : undefined}
                required
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                className="cat-input"
              />
            </div>
            <div className="cat-field">
              <label htmlFor="coupon-min">Min Order Amount (₹)</label>
              <input
                id="coupon-min"
                type="number"
                min="0"
                value={form.minOrderAmount}
                onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                className="cat-input"
              />
            </div>
          </div>

          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="coupon-max">Max Discount Cap (₹)</label>
              <input
                id="coupon-max"
                type="number"
                min="0"
                value={form.maxDiscountAmount}
                onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })}
                className="cat-input"
              />
            </div>
            <div className="cat-field">
              <label htmlFor="coupon-exp">Expiry Date (Optional)</label>
              <input
                id="coupon-exp"
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className="cat-input"
              />
            </div>
          </div>

          <div className="coupon-scope-box">
            <div className="coupon-scope-top">
              <div>
                <div className="coupon-scope-title">
                  Coupon Eligibility (Categories &amp; Products)
                </div>
                <div className="coupon-scope-sub">
                  {totalSelectedScope === 0
                    ? 'Applies storewide to all products.'
                    : `Restricted to ${form.applicableCategories.length} category(ies) and ${form.applicableProducts.length} product(s).`}
                </div>
              </div>
            </div>

            <div className="coupon-scope-segmented" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={scopeTab === 'all'}
                onClick={() => {
                  setScopeTab('all');
                  setForm((prev) => ({
                    ...prev,
                    applicableCategories: [],
                    applicableProducts: [],
                  }));
                }}
                className={`coupon-scope-seg-btn ${scopeTab === 'all' ? 'active' : ''}`}
              >
                All Products
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scopeTab === 'categories'}
                onClick={() => setScopeTab('categories')}
                className={`coupon-scope-seg-btn ${scopeTab === 'categories' ? 'active' : ''}`}
              >
                <Layers size={13} />
                Categories
                <span className="coupon-scope-seg-count">
                  {form.applicableCategories.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scopeTab === 'products'}
                onClick={() => setScopeTab('products')}
                className={`coupon-scope-seg-btn ${scopeTab === 'products' ? 'active' : ''}`}
              >
                <Package size={13} />
                Products
                <span className="coupon-scope-seg-count">
                  {form.applicableProducts.length}
                </span>
              </button>
            </div>

            {scopeTab === 'all' ? (
              <div className="coupon-scope-all-banner">
                <span>
                  This coupon applies to <strong>all products</strong> across every category.
                </span>
              </div>
            ) : scopeTab === 'categories' ? (
              <ScopeMultiPicker
                items={filteredCategories}
                selectedIds={form.applicableCategories}
                lookupMap={categoryLookup}
                onToggle={(id) => toggleScopeId('applicableCategories', id)}
                onRemove={(id) => toggleScopeId('applicableCategories', id)}
                searchValue={categorySearch}
                onSearchChange={setCategorySearch}
                searchPlaceholder="Filter categories by name..."
                emptyMessage="No categories found."
                renderMeta={(cat) =>
                  `${cat.productCount ?? 0} ${cat.productCount === 1 ? 'product' : 'products'}`
                }
              />
            ) : (
              <ScopeMultiPicker
                items={filteredProducts}
                selectedIds={form.applicableProducts}
                lookupMap={allKnownProducts}
                onToggle={(id) => toggleScopeId('applicableProducts', id)}
                onRemove={(id) => toggleScopeId('applicableProducts', id)}
                searchValue={productSearch}
                onSearchChange={setProductSearch}
                searchPlaceholder="Search products by name, SKU, or category..."
                emptyMessage="No matching products found."
                showThumb
                renderMeta={(prod) =>
                  `₹${Number(prod.salePrice || 0).toLocaleString('en-IN')}`
                }
              />
            )}
          </div>
        </div>

        <div className="block-modal-actions coupon-modal-footer">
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
            className="btn-add-category"
            style={{ border: 'none' }}
            disabled={saving}
          >
            <Check size={14} /> {saving ? 'Saving...' : 'Save Coupon'}
          </button>
        </div>
      </form>
    </div>
  );
}
