// Deal Module 01: Target Product, Edition/Variant, Color Swatch, and Spotlight Image

import { Check, Package, Search, X } from 'lucide-react';

export default function DealTargetModule({
  form,
  setForm,
  selectedProduct,
  filteredProducts,
  categories,
  productSearch,
  setProductSearch,
  productCategoryFilter,
  setProductCategoryFilter,
  availableColors,
  availableImages,
  handleProductChange,
  handleVariantChange,
  handleColorSelect,
}) {
  return (
    <section className="deal-bento-card">
      <div className="deal-bento-card-head">
        <div className="deal-bento-step">
          <span className="deal-bento-num">01</span>
          <Package size={15} />
          <h3>Target &amp; Media</h3>
        </div>
        {selectedProduct && (
          <span className="deal-selected-pill" title={selectedProduct.name}>
            {selectedProduct.name}
          </span>
        )}
      </div>

      <div className="deal-bento-card-body">
        <div className="deal-field">
          <label htmlFor="deal-product-search">Find Product</label>
          <div className="deal-product-filter-row">
            <div className="deal-product-search-wrap">
              <Search size={14} className="deal-product-search-icon" />
              <input
                id="deal-product-search"
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search name, brand, or SKU..."
              />
              {productSearch && (
                <button
                  type="button"
                  onClick={() => setProductSearch('')}
                  className="deal-product-search-clear"
                  aria-label="Clear product search"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <select
              aria-label="Filter target products by category"
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
              className="deal-product-cat-select"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="deal-product-picker-list" role="listbox" aria-label="Target products">
          {filteredProducts.length === 0 ? (
            <div className="deal-product-picker-empty">
              <span>No matching products found.</span>
              {(productSearch || productCategoryFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setProductSearch('');
                    setProductCategoryFilter('all');
                  }}
                  className="deal-preset-chip"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            filteredProducts.map((p) => {
              const isSelected = p._id === form.product;
              const thumb = p.images?.[0] || '';
              return (
                <button
                  key={p._id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleProductChange(p._id)}
                  className={`deal-product-option ${isSelected ? 'is-selected' : ''}`}
                >
                  <div className="deal-product-option-left">
                    {thumb && (
                      <img
                        src={thumb}
                        alt={p.name}
                        className="deal-product-option-thumb"
                      />
                    )}
                    <div className="deal-product-option-copy">
                      <strong>{p.name}</strong>
                      <span>
                        {p.category?.name || 'Uncategorized'}
                        {p.sku ? ` • ${p.sku}` : ''} • ₹
                        {(p.salePrice || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="deal-product-option-check" aria-hidden="true">
                      <Check size={13} />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {selectedProduct && (
          <>
            {(selectedProduct.variants || []).length > 0 && (
              <div className="deal-field">
                <div className="deal-field-head-inline">
                  <label htmlFor="deal-variant-select">Edition (Base vs Variant)</label>
                  <button
                    type="button"
                    onClick={() => handleVariantChange('')}
                    className={`deal-base-quick-btn ${!form.variantId ? 'is-active' : ''}`}
                  >
                    Base Product
                  </button>
                </div>
                <select
                  id="deal-variant-select"
                  value={form.variantId}
                  onChange={(e) => handleVariantChange(e.target.value)}
                >
                  <option value="">
                    Base Product — ₹{(selectedProduct.salePrice || 0).toLocaleString('en-IN')} (MRP ₹
                    {(selectedProduct.regularPrice || 0).toLocaleString('en-IN')})
                  </option>
                  {selectedProduct.variants.map((v) => (
                    <option key={v._id} value={v._id}>
                      {[v.color || 'Default', v.tier || 'Standard'].join(' • ')} — ₹
                      {(v.salePrice || 0).toLocaleString('en-IN')} (Stock: {v.stock ?? 0})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {Boolean(form.variantId) && availableColors.length > 0 && (
              <div className="deal-field">
                <label>Color Swatch</label>
                <div className="deal-color-row">
                  {availableColors.map((entry) => {
                    const isColorActive =
                      form.variantColor.toLowerCase() === entry.color.toLowerCase();
                    return (
                      <button
                        key={entry.color}
                        type="button"
                        onClick={() => handleColorSelect(entry)}
                        className={`deal-color-chip ${isColorActive ? 'is-selected' : ''}`}
                      >
                        <span
                          className="deal-color-dot"
                          style={{ backgroundColor: entry.hex || '#94a3b8' }}
                          aria-hidden="true"
                        />
                        <span>{entry.color}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {availableImages.length > 0 && (
              <div className="deal-field">
                <label>
                  Spotlight Image (
                  {form.variantId && form.variantColor
                    ? `${form.variantColor} Only`
                    : 'Base Product Only'}
                  )
                </label>
                <div className="deal-image-picker-grid">
                  {availableImages.map((imgUrl, idx) => {
                    const isImgActive = form.image === imgUrl;
                    return (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, image: imgUrl }))}
                        className={`deal-image-option ${isImgActive ? 'is-selected' : ''}`}
                        aria-label={`Select banner image ${idx + 1}`}
                      >
                        <img src={imgUrl} alt={`Option ${idx + 1}`} />
                        {isImgActive && (
                          <span className="deal-image-check" aria-hidden="true">
                            <Check size={11} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
