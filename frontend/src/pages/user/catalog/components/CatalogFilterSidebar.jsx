// Catalog Filter Sidebar: Category, Price Bracket, Brand, and Hardware Tier accordions

import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';

const PRICE_PRESETS = [
  { label: 'Under ₹50k', min: '', max: '50000' },
  { label: '₹50k–₹2L', min: '50000', max: '200000' },
  { label: '₹2L+', min: '200000', max: '' },
];

export default function CatalogFilterSidebar({
  activeFilterCount,
  hasActiveFilters,
  onClearAllFilters,
  openSections,
  toggleFilterSection,
  filterMeta,
  selectedCategories,
  toggleCategorySlug,
  minPriceParam,
  maxPriceParam,
  minPriceInput,
  setMinPriceInput,
  maxPriceInput,
  setMaxPriceInput,
  applyPriceFilter,
  onPricePresetClick,
  selectedBrands,
  toggleBrandName,
  selectedTier,
  onSelectTier,
}) {
  return (
    <aside className="catalog-sidebar">
      <div className="filter-sidebar-header">
        <span className="filter-sidebar-title">
          <SlidersHorizontal size={14} color="#ff5722" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="filter-active-badge">{activeFilterCount}</span>
          )}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearAllFilters}
            className="btn-clear-all-filters"
          >
            Reset
          </button>
        )}
      </div>

      <div className="filter-accordion-section">
        <button
          type="button"
          className="filter-accordion-trigger"
          aria-expanded={openSections.category}
          onClick={() => toggleFilterSection('category')}
        >
          <span>Category</span>
          <ChevronDown
            size={14}
            className={`filter-accordion-chevron${openSections.category ? ' is-open' : ''}`}
          />
        </button>

        {openSections.category && (
          <div className="filter-accordion-body">
            {filterMeta.categories.map((cat) => {
              const isChecked = selectedCategories.includes(cat.slug);
              return (
                <button
                  key={cat._id}
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  onClick={() => toggleCategorySlug(cat.slug)}
                  className={`filter-check-row${isChecked ? ' is-checked' : ''}`}
                >
                  <span className="filter-check-left">
                    <span className={`filter-custom-checkbox${isChecked ? ' is-checked' : ''}`}>
                      {isChecked && <Check size={11} strokeWidth={3} />}
                    </span>
                    <span className="filter-check-label">{cat.name}</span>
                  </span>
                  <span className={`filter-count-pill${isChecked ? ' is-active' : ''}`}>
                    {cat.productCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="filter-accordion-section">
        <button
          type="button"
          className="filter-accordion-trigger"
          aria-expanded={openSections.price}
          onClick={() => toggleFilterSection('price')}
        >
          <span>Price Bracket</span>
          <ChevronDown
            size={14}
            className={`filter-accordion-chevron${openSections.price ? ' is-open' : ''}`}
          />
        </button>

        {openSections.price && (
          <div className="filter-accordion-body filter-price-body">
            <div className="price-presets-row">
              {PRICE_PRESETS.map((preset) => {
                const isPresetActive =
                  minPriceParam === preset.min && maxPriceParam === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onPricePresetClick(preset)}
                    className={`price-preset-chip${isPresetActive ? ' is-active' : ''}`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="price-inputs-row">
              <div className="price-box-field">
                <span>MIN (₹)</span>
                <input
                  type="number"
                  min="0"
                  placeholder={String(filterMeta.priceRange.min)}
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                  onBlur={applyPriceFilter}
                  onKeyDown={(e) => e.key === 'Enter' && applyPriceFilter()}
                />
              </div>
              <span style={{ color: '#9ca3af' }}>–</span>
              <div className="price-box-field">
                <span>MAX (₹)</span>
                <input
                  type="number"
                  min="0"
                  placeholder={String(filterMeta.priceRange.max)}
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                  onBlur={applyPriceFilter}
                  onKeyDown={(e) => e.key === 'Enter' && applyPriceFilter()}
                />
              </div>
            </div>

            <input
              type="range"
              min={filterMeta.priceRange.min || 0}
              max={filterMeta.priceRange.max || 1500000}
              step="1000"
              value={Number(maxPriceInput) || filterMeta.priceRange.max || 1500000}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              onMouseUp={applyPriceFilter}
              onTouchEnd={applyPriceFilter}
              className="price-range-slider"
              aria-label="Maximum price range slider"
            />
          </div>
        )}
      </div>

      {filterMeta.brands.length > 0 && (
        <div className="filter-accordion-section">
          <button
            type="button"
            className="filter-accordion-trigger"
            aria-expanded={openSections.brand}
            onClick={() => toggleFilterSection('brand')}
          >
            <span>Brand</span>
            <ChevronDown
              size={14}
              className={`filter-accordion-chevron${openSections.brand ? ' is-open' : ''}`}
            />
          </button>

          {openSections.brand && (
            <div className="filter-accordion-body">
              {filterMeta.brands.map((b) => {
                const isChecked = selectedBrands.includes(b.name);
                return (
                  <button
                    key={b.name}
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    onClick={() => toggleBrandName(b.name)}
                    className={`filter-check-row${isChecked ? ' is-checked' : ''}`}
                  >
                    <span className="filter-check-left">
                      <span className={`filter-custom-checkbox${isChecked ? ' is-checked' : ''}`}>
                        {isChecked && <Check size={11} strokeWidth={3} />}
                      </span>
                      <span className="filter-check-label">{b.name}</span>
                    </span>
                    <span className={`filter-count-pill${isChecked ? ' is-active' : ''}`}>
                      {b.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="filter-accordion-section is-last">
        <button
          type="button"
          className="filter-accordion-trigger"
          aria-expanded={openSections.tier}
          onClick={() => toggleFilterSection('tier')}
        >
          <span>Hardware Tier</span>
          <ChevronDown
            size={14}
            className={`filter-accordion-chevron${openSections.tier ? ' is-open' : ''}`}
          />
        </button>

        {openSections.tier && (
          <div className="filter-accordion-body">
            <div className="tier-segmented-track">
              {['Standard', 'Pro'].map((tierName) => (
                <button
                  key={tierName}
                  type="button"
                  onClick={() => onSelectTier(selectedTier === tierName ? '' : tierName)}
                  className={`tier-segmented-btn${selectedTier === tierName ? ' active' : ''}`}
                >
                  {tierName}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
