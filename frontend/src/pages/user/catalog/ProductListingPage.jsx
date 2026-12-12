// Product Listing Page: display filterable robotics catalog with URL-synced pagination

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  X,
  Check,
  ChevronLeft,
  PackageSearch,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import ProductCard from '@/components/user/catalog/ProductCard';
import './ProductListingPage.css';

// --- Constants & Helpers ---
const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured Allocations' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'name_asc', label: 'Name: A–Z' },
  { value: 'name_desc', label: 'Name: Z–A' },
  { value: 'latest', label: 'Newest Arrivals' },
];

const CATALOG_PAGE_LIMIT = 12;

const PRICE_PRESETS = [
  { label: 'Under ₹50k', min: '', max: '50000' },
  { label: '₹50k–₹2L', min: '50000', max: '200000' },
  { label: '₹2L+', min: '200000', max: '' },
];

const buildPaginationItems = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis-left');
  for (let num = start; num <= end; num += 1) {
    pages.push(num);
  }
  if (end < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);

  return pages;
};

export default function ProductListingPage() {
  // --- State ---
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [filterMeta, setFilterMeta] = useState({
    categories: [],
    brands: [],
    priceRange: { min: 0, max: 1500000 },
  });
  const [filtersLoaded, setFiltersLoaded] = useState(false);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalProducts: 0,
    showingFrom: 0,
    showingTo: 0,
  });
  const [loadedQueryKey, setLoadedQueryKey] = useState(null);
  const [openSections, setOpenSections] = useState({
    category: true,
    price: true,
    brand: false,
    tier: true,
  });

  const searchQuery = searchParams.get('search') || '';
  const selectedCategoryParam = searchParams.get('category') || '';
  const selectedBrandParam = searchParams.get('brand') || '';
  const selectedTier = searchParams.get('tier') || '';
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const sortBy = searchParams.get('sort') || 'featured';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const currentQueryKey = `${searchQuery}|${selectedCategoryParam}|${selectedBrandParam}|${selectedTier}|${minPriceParam}|${maxPriceParam}|${sortBy}|${page}`;
  const loading = loadedQueryKey !== currentQueryKey;

  const selectedCategories = useMemo(
    () => selectedCategoryParam.split(',').filter(Boolean),
    [selectedCategoryParam]
  );
  const selectedBrands = useMemo(
    () => selectedBrandParam.split(',').filter(Boolean),
    [selectedBrandParam]
  );

  const [minPriceInput, setMinPriceInput] = useState(minPriceParam);
  const [maxPriceInput, setMaxPriceInput] = useState(maxPriceParam);
  const [prevPriceParams, setPrevPriceParams] = useState(`${minPriceParam}|${maxPriceParam}`);
  if (`${minPriceParam}|${maxPriceParam}` !== prevPriceParams) {
    setPrevPriceParams(`${minPriceParam}|${maxPriceParam}`);
    setMinPriceInput(minPriceParam);
    setMaxPriceInput(maxPriceParam);
  }

  // --- Effects ---
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    let active = true;
    axiosInstance
      .get('/products/filters')
      .then(({ data }) => {
        if (!active) return;
        setFilterMeta({
          categories: data.categories || [],
          brands: data.brands || [],
          priceRange: data.priceRange || { min: 0, max: 1500000 },
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setFiltersLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    axiosInstance
      .get('/products', {
        params: {
          search: searchQuery || undefined,
          category: selectedCategoryParam || undefined,
          brand: selectedBrandParam || undefined,
          tier: selectedTier || undefined,
          minPrice: minPriceParam || undefined,
          maxPrice: maxPriceParam || undefined,
          sort: sortBy,
          page,
          limit: CATALOG_PAGE_LIMIT,
        },
      })
      .then(({ data }) => {
        if (!active) return;
        setProducts(data.products || []);
        setPagination(data.pagination);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load products');
        }
      })
      .finally(() => {
        if (active) setLoadedQueryKey(currentQueryKey);
      });

    return () => {
      active = false;
    };
  }, [
    searchQuery,
    selectedCategoryParam,
    selectedBrandParam,
    selectedTier,
    minPriceParam,
    maxPriceParam,
    sortBy,
    page,
    currentQueryKey,
  ]);

  // --- Handlers ---
  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === undefined || val === null || val === '') {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    });
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const toggleCategorySlug = (slug) => {
    const exists = selectedCategories.includes(slug);
    const updated = exists
      ? selectedCategories.filter((s) => s !== slug)
      : [...selectedCategories, slug];
    updateParams({ category: updated.join(',') });
  };

  const toggleBrandName = (brandName) => {
    const exists = selectedBrands.includes(brandName);
    const updated = exists
      ? selectedBrands.filter((b) => b !== brandName)
      : [...selectedBrands, brandName];
    updateParams({ brand: updated.join(',') });
  };

  const handleClearSearchQuery = () => {
    updateParams({ search: '' });
  };

  const applyPriceFilter = () => {
    updateParams({
      minPrice: minPriceInput.trim(),
      maxPrice: maxPriceInput.trim(),
    });
  };

  const handlePricePresetClick = (preset) => {
    const isAlreadyActive =
      minPriceParam === preset.min && maxPriceParam === preset.max;

    if (isAlreadyActive) {
      setMinPriceInput('');
      setMaxPriceInput('');
      updateParams({ minPrice: '', maxPrice: '' });
      return;
    }

    setMinPriceInput(preset.min);
    setMaxPriceInput(preset.max);
    updateParams({ minPrice: preset.min, maxPrice: preset.max });
  };

  const toggleFilterSection = (sectionKey) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  };

  const handleClearAllFilters = () => {
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams(searchQuery ? { search: searchQuery } : {});
  };

  // --- Derived Data ---
  const matchedSingleCategory =
    selectedCategories.length === 1
      ? filterMeta.categories.find((c) => c.slug === selectedCategories[0]) || null
      : null;

  const hasUnknownCategory =
    filtersLoaded &&
    selectedCategories.length > 0 &&
    selectedCategories.some(
      (slug) => !filterMeta.categories.some((c) => c.slug === slug)
    );

  const handleClearSearchAndSecondaryFilters = () => {
    setMinPriceInput('');
    setMaxPriceInput('');
    const next = new URLSearchParams();
    if (selectedCategoryParam && !hasUnknownCategory) {
      next.set('category', selectedCategoryParam);
    }
    setSearchParams(next);
  };

  const handleResetToAllCatalog = () => {
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams({});
  };

  const handlePageChange = (nextPage) => {
    const safePage = Math.max(1, Math.min(pagination.totalPages || 1, nextPage));
    if (safePage === page) return;
    updateParams({ page: safePage === 1 ? undefined : safePage }, false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isOutOfRangePage =
    !hasUnknownCategory &&
    pagination.totalProducts > 0 &&
    products.length === 0 &&
    page > pagination.totalPages;

  const activeCategoryHeading = hasUnknownCategory
    ? 'Category Not Found'
    : matchedSingleCategory
      ? `${matchedSingleCategory.name} Robotics Catalog`
      : selectedCategories.length > 1
        ? 'Filtered Categories Catalog'
        : searchQuery
          ? `Results for "${searchQuery}"`
          : 'All Autonomous Robotics Catalog';

  const breadcrumbCurrentLabel = hasUnknownCategory
    ? 'Category Not Found'
    : matchedSingleCategory
      ? matchedSingleCategory.name
      : selectedCategories.length === 1
        ? selectedCategories[0]
        : selectedCategories.length > 1
          ? `${selectedCategories.length} Categories`
          : '';

  const hasSecondaryFilters = Boolean(
    selectedBrands.length || selectedTier || minPriceParam || maxPriceParam
  );

  const hasActiveFilters = Boolean(selectedCategories.length || hasSecondaryFilters);

  const activeFilterChips = [
    ...selectedCategories.map((slug) => {
      const matched = filterMeta.categories.find((c) => c.slug === slug);
      return {
        key: `cat-${slug}`,
        label: matched ? matched.name : slug,
        onRemove: () => toggleCategorySlug(slug),
      };
    }),
    ...selectedBrands.map((brandName) => ({
      key: `brand-${brandName}`,
      label: brandName,
      onRemove: () => toggleBrandName(brandName),
    })),
    ...(minPriceParam || maxPriceParam
      ? [
          {
            key: 'price',
            label: `₹${minPriceParam ? Number(minPriceParam).toLocaleString('en-IN') : '0'} – ${
              maxPriceParam
                ? `₹${Number(maxPriceParam).toLocaleString('en-IN')}`
                : 'Max'
            }`,
            onRemove: () => {
              setMinPriceInput('');
              setMaxPriceInput('');
              updateParams({ minPrice: '', maxPrice: '' });
            },
          },
        ]
      : []),
    ...(selectedTier
      ? [
          {
            key: `tier-${selectedTier}`,
            label: `Tier: ${selectedTier}`,
            onRemove: () => updateParams({ tier: '' }),
          },
        ]
      : []),
  ];

  const activeFilterCount = activeFilterChips.length;

  const paginationItems = useMemo(
    () => buildPaginationItems(page, pagination.totalPages || 1),
    [page, pagination.totalPages]
  );

  const showingFrom = pagination.showingFrom ?? (products.length ? (page - 1) * CATALOG_PAGE_LIMIT + 1 : 0);
  const showingTo = pagination.showingTo ?? (products.length ? (page - 1) * CATALOG_PAGE_LIMIT + products.length : 0);

  // --- Render ---
  return (
    <div className="catalog-page">
      {/* Breadcrumb */}
      <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        {breadcrumbCurrentLabel ? (
          <>
            <Link to="/products">Catalog</Link>
            <ChevronRight size={13} />
            <strong style={{ color: '#111827' }}>{breadcrumbCurrentLabel}</strong>
          </>
        ) : (
          <strong style={{ color: '#111827' }}>Catalog</strong>
        )}
      </nav>

      {/* Header */}
      <div className="catalog-header-bar">
        <div className="catalog-title-group">
          <h1>{activeCategoryHeading}</h1>
          <span className="catalog-units-badge">
            {pagination.totalProducts} Active {pagination.totalProducts === 1 ? 'Unit' : 'Units'}
          </span>
        </div>

        <div className="catalog-controls-right">
          {searchQuery && (
            <span className="catalog-active-search-pill">
              Search: "{searchQuery}"
              <button
                type="button"
                onClick={handleClearSearchQuery}
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            </span>
          )}

          <MobifysSelect
            id="catalog-sort-select"
            value={sortBy}
            onChange={(nextSort) => updateParams({ sort: nextSort })}
            prefix="Sort by:"
            align="right"
            ariaLabel="Sort catalog products"
            options={SORT_OPTIONS}
          />
        </div>
      </div>

      <div className="catalog-layout-grid">
        {/* Filters Sidebar */}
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
                onClick={handleClearAllFilters}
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
                        onClick={() => handlePricePresetClick(preset)}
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
                      onClick={() =>
                        updateParams({ tier: selectedTier === tierName ? '' : tierName })
                      }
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

        {/* Product Grid */}
        <div className="catalog-results-column">
          {activeFilterChips.length > 0 && (
            <div className="catalog-active-chips-bar" aria-label="Active filters">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="catalog-active-chip"
                >
                  <span>{chip.label}</span>
                  <X size={12} />
                </button>
              ))}
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="catalog-chips-clear-btn"
              >
                Clear all
              </button>
            </div>
          )}
          {loading ? (
            <div className="catalog-empty-state">
              <div className="catalog-empty-icon">
                <PackageSearch size={28} />
              </div>
              <h3>Loading robotics catalog...</h3>
              <p>Fetching available hardware units and specifications.</p>
            </div>
          ) : products.length === 0 ? (
            <div className="catalog-empty-state" role="status">
              <div className="catalog-empty-icon">
                <PackageSearch size={30} />
              </div>

              {hasUnknownCategory ? (
                <>
                  <h3>Category not found</h3>
                  <p>
                    The category{' '}
                    <strong>“{selectedCategories.join(', ')}”</strong> does not exist
                    or is no longer active in our catalog.
                  </p>
                  <div className="catalog-empty-actions">
                    <button
                      type="button"
                      onClick={handleResetToAllCatalog}
                      className="catalog-btn-primary"
                    >
                      Browse All Hardware
                    </button>
                  </div>
                  {filterMeta.categories.length > 0 && (
                    <div className="catalog-empty-chips">
                      <span>Explore available categories:</span>
                      <div className="catalog-empty-chip-list">
                        {filterMeta.categories.map((cat) => (
                          <Link
                            key={cat._id}
                            to={`/products?category=${encodeURIComponent(cat.slug)}`}
                            className="catalog-empty-chip"
                          >
                            {cat.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : isOutOfRangePage ? (
                <>
                  <h3>Page {page} not found</h3>
                  <p>
                    This view only has <strong>{pagination.totalPages}</strong>{' '}
                    {pagination.totalPages === 1 ? 'page' : 'pages'} of available
                    robots.
                  </p>
                  <div className="catalog-empty-actions">
                    <button
                      type="button"
                      onClick={() => handlePageChange(1)}
                      className="catalog-btn-primary"
                    >
                      Go to Page 1
                    </button>
                    <button
                      type="button"
                      onClick={handleResetToAllCatalog}
                      className="catalog-btn-secondary"
                    >
                      Browse All Hardware
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3>
                    {matchedSingleCategory && !hasSecondaryFilters && !searchQuery
                      ? `No products in ${matchedSingleCategory.name} yet`
                      : 'No matching robots found'}
                  </h3>
                  <p>
                    {hasSecondaryFilters || searchQuery
                      ? 'Try clearing your search query or adjusting your category, price bracket, brand, or hardware tier filters.'
                      : 'There are currently no listed products available in this category.'}
                  </p>
                  <div className="catalog-empty-actions">
                    {(hasSecondaryFilters || searchQuery) && (
                      <button
                        type="button"
                        onClick={handleClearSearchAndSecondaryFilters}
                        className="catalog-btn-primary"
                      >
                        {matchedSingleCategory
                          ? `Reset Filters in ${matchedSingleCategory.name}`
                          : 'Reset All Filters'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetToAllCatalog}
                      className={
                        hasSecondaryFilters || searchQuery
                          ? 'catalog-btn-secondary'
                          : 'catalog-btn-primary'
                      }
                    >
                      Browse All Hardware
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="catalog-products-grid">
              {products.map((prod) => (
                <ProductCard key={prod._id} product={prod} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!loading && !hasUnknownCategory && pagination.totalPages > 1 && products.length > 0 && (
            <nav className="catalog-pagination-bar" aria-label="Catalog pagination">
              <div className="catalog-pagination-info">
                Showing <strong>{showingFrom}</strong>–<strong>{showingTo}</strong> of{' '}
                <strong>{pagination.totalProducts}</strong> units
              </div>

              <div className="catalog-pagination-controls">
                <button
                  type="button"
                  className="catalog-page-nav-btn"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={15} />
                  <span>Prev</span>
                </button>

                <div className="catalog-page-numbers">
                  {paginationItems.map((item) =>
                    typeof item === 'string' ? (
                      <span key={item} className="catalog-page-ellipsis" aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handlePageChange(item)}
                        className={`catalog-page-btn${page === item ? ' active' : ''}`}
                        aria-label={`Page ${item}`}
                        aria-current={page === item ? 'page' : undefined}
                      >
                        {item}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  className="catalog-page-nav-btn"
                  disabled={page >= pagination.totalPages}
                  onClick={() => handlePageChange(page + 1)}
                  aria-label="Next page"
                >
                  <span>Next</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}