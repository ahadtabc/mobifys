// ProductListingPage: browsable product catalog with filters, sorting, and pagination

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  SlidersHorizontal,
  LayoutGrid,
  List,
  X,
  ChevronLeft,
  PackageSearch,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../api/axiosInstance';
import MobifysSelect from '../../components/MobifysSelect';
import ProductCard from '../../components/user/ProductCard';
import './ProductListingPage.css';

// --- Constants ---
const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured Allocations' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'name_asc', label: 'Name: A–Z' },
  { value: 'name_desc', label: 'Name: Z–A' },
  { value: 'latest', label: 'Newest Arrivals' },
];

export default function ProductListingPage() {
  // --- State ---
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [filterMeta, setFilterMeta] = useState({
    categories: [],
    brands: [],
    priceRange: { min: 0, max: 1500000 },
  });
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalProducts: 0,
  });
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');

  const searchQuery = searchParams.get('search') || '';
  const selectedCategoryParam = searchParams.get('category') || '';
  const selectedBrandParam = searchParams.get('brand') || '';
  const selectedTier = searchParams.get('tier') || '';
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const sortBy = searchParams.get('sort') || 'featured';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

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

  // --- Effects ---
  useEffect(() => {
    setMinPriceInput(minPriceParam);
    setMaxPriceInput(maxPriceParam);
  }, [minPriceParam, maxPriceParam]);

  useEffect(() => {
    axiosInstance
      .get('/products/filters')
      .then(({ data }) => {
        setFilterMeta({
          categories: data.categories || [],
          brands: data.brands || [],
          priceRange: data.priceRange || { min: 0, max: 1500000 },
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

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
          limit: 9,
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
        if (active) setLoading(false);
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

  const applyPriceFilter = () => {
    updateParams({
      minPrice: minPriceInput.trim(),
      maxPrice: maxPriceInput.trim(),
    });
  };

  const handleClearAllFilters = () => {
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams(searchQuery ? { search: searchQuery } : {});
  };

  const activeCategoryHeading = useMemo(() => {
    if (selectedCategories.length === 1) {
      const matched = filterMeta.categories.find((c) => c.slug === selectedCategories[0]);
      if (matched) return `${matched.name} Robotics Catalog`;
    }
    if (searchQuery) {
      return `Results for "${searchQuery}"`;
    }
    return 'All Autonomous Robotics Catalog';
  }, [selectedCategories, filterMeta.categories, searchQuery]);

  const hasActiveFilters = Boolean(
    selectedCategories.length ||
      selectedBrands.length ||
      selectedTier ||
      minPriceParam ||
      maxPriceParam
  );

  // --- Render ---
  return (
    <div className="catalog-page">
      {/* Breadcrumb */}
      <nav className="catalog-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight size={13} />
        <span>Catalog</span>
        {selectedCategories.length === 1 && (
          <>
            <ChevronRight size={13} />
            <strong style={{ color: '#111827' }}>{selectedCategories[0]}</strong>
          </>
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
                onClick={() => updateParams({ search: '' })}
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

          <div className="view-mode-toggle">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`view-mode-btn ${viewMode === 'grid' ? 'active' : ''}`}
              aria-label="Grid view"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`view-mode-btn ${viewMode === 'list' ? 'active' : ''}`}
              aria-label="List view"
            >
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      <div className="catalog-layout-grid">
        {/* Filters Sidebar */}
        <aside className="catalog-sidebar">
          <div className="filter-sidebar-header">
            <span className="filter-sidebar-title">
              <SlidersHorizontal size={14} color="#ff5722" /> FILTERS
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="btn-clear-all-filters"
              >
                CLEAR ALL
              </button>
            )}
          </div>

          <div className="filter-group">
            <span className="filter-group-label">CATEGORY</span>
            {filterMeta.categories.map((cat) => {
              const isChecked = selectedCategories.includes(cat.slug);
              return (
                <label key={cat._id} className="filter-check-row">
                  <span className="filter-check-left">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCategorySlug(cat.slug)}
                    />
                    <span>{cat.name}</span>
                  </span>
                  <span className={`filter-count-pill ${isChecked ? 'is-active' : ''}`}>
                    {cat.productCount}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="filter-group">
            <span className="filter-group-label">PRICE BRACKET</span>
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
            />
          </div>

          {filterMeta.brands.length > 0 && (
            <div className="filter-group">
              <span className="filter-group-label">BRAND</span>
              {filterMeta.brands.map((b) => {
                const isChecked = selectedBrands.includes(b.name);
                return (
                  <label key={b.name} className="filter-check-row">
                    <span className="filter-check-left">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleBrandName(b.name)}
                      />
                      <span>{b.name}</span>
                    </span>
                    <span className={`filter-count-pill ${isChecked ? 'is-active' : ''}`}>
                      {b.count}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="filter-group">
            <span className="filter-group-label">VARIANT HARDWARE TIER</span>
            <div className="tier-toggle-pills">
              {['Standard', 'Pro'].map((tierName) => (
                <button
                  key={tierName}
                  type="button"
                  onClick={() =>
                    updateParams({ tier: selectedTier === tierName ? '' : tierName })
                  }
                  className={`tier-pill-btn ${selectedTier === tierName ? 'active' : ''}`}
                >
                  {selectedTier === tierName ? `✓ ${tierName}` : tierName}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div>
          {loading ? (
            <div className="catalog-empty-state">
              <p style={{ fontSize: '13px', color: '#6b7280' }}>Loading robotics catalog...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="catalog-empty-state">
              <PackageSearch size={36} color="#ff5722" />
              <h3 style={{ fontSize: '17px', fontWeight: 700 }}>No matching robots found</h3>
              <p style={{ fontSize: '12px', color: '#6b7280', maxWidth: '380px' }}>
                Try clearing your search query or adjusting your category, price range, or brand filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMinPriceInput('');
                  setMaxPriceInput('');
                  setSearchParams({});
                }}
                className="btn-add-category"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className={`catalog-products-grid ${viewMode === 'list' ? 'is-list' : ''}`}>
              {products.map((prod) => (
                <ProductCard key={prod._id} product={prod} viewMode={viewMode} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="catalog-pagination">
              <button
                type="button"
                className="cat-page-nav-btn"
                disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 }, false)}
              >
                <ChevronLeft size={14} />
              </button>
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => updateParams({ page: pageNum }, false)}
                  className={page === pageNum ? 'page-btn active' : 'page-btn'}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                className="cat-page-nav-btn"
                disabled={page >= pagination.totalPages}
                onClick={() => updateParams({ page: page + 1 }, false)}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}