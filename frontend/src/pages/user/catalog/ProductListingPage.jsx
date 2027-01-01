// Product Listing Page: display filterable robotics catalog with URL-synced pagination

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronRight, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { readCachedApi, swrGet } from '@/utils/apiCache';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';
import MobifysSelect from '@/components/common/MobifysSelect';
import TimelessLoader from '@/components/common/TimelessLoader';
import ProductCard from '@/components/user/catalog/ProductCard';
import CatalogFilterSidebar from './components/CatalogFilterSidebar';
import CatalogEmptyState from './components/CatalogEmptyState';
import CatalogPaginationBar from './components/CatalogPaginationBar';
import '@/styles/pages/user/catalog/ProductListingPage.css';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured Allocations' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'name_asc', label: 'Name: Aâ€“Z' },
  { value: 'name_desc', label: 'Name: Zâ€“A' },
  { value: 'latest', label: 'Newest Arrivals' },
];

const CATALOG_PAGE_LIMIT = 12;

const buildPaginationItems = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('ellipsis-left');
  for (let num = start; num <= end; num += 1) pages.push(num);
  if (end < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);
  return pages;
};

export default function ProductListingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [productsState, setProductsState] = useState([]);
  const [filterMeta, setFilterMeta] = useState(() => {
    const cached = readCachedApi('/products/filters');
    return {
      categories: cached?.categories || [],
      brands: cached?.brands || [],
      priceRange: cached?.priceRange || { min: 0, max: 1500000 },
    };
  });
  const [filtersLoaded, setFiltersLoaded] = useState(
    () => Boolean(readCachedApi('/products/filters'))
  );
  const [paginationState, setPaginationState] = useState({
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

  const queryRequestParams = useMemo(
    () => ({
      search: searchQuery || undefined,
      category: selectedCategoryParam || undefined,
      brand: selectedBrandParam || undefined,
      tier: selectedTier || undefined,
      minPrice: minPriceParam || undefined,
      maxPrice: maxPriceParam || undefined,
      sort: sortBy,
      page,
      limit: CATALOG_PAGE_LIMIT,
    }),
    [
      searchQuery,
      selectedCategoryParam,
      selectedBrandParam,
      selectedTier,
      minPriceParam,
      maxPriceParam,
      sortBy,
      page,
    ]
  );

  const currentQueryKey = `${searchQuery}|${selectedCategoryParam}|${selectedBrandParam}|${selectedTier}|${minPriceParam}|${maxPriceParam}|${sortBy}|${page}`;
  const isCurrentQueryInState = loadedQueryKey === currentQueryKey;
  const cachedQueryData = useMemo(
    () => (isCurrentQueryInState ? null : readCachedApi('/products', { params: queryRequestParams })),
    [isCurrentQueryInState, queryRequestParams]
  );

  const products = isCurrentQueryInState
    ? productsState
    : cachedQueryData?.products || [];
  const pagination = isCurrentQueryInState
    ? paginationState
    : cachedQueryData?.pagination || paginationState;
  const loading = !isCurrentQueryInState && !cachedQueryData;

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

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadFilters = useCallback((force = false) => {
    swrGet('/products/filters', undefined, {
      ttlMs: 60000,
      force,
      onRevalidate: (freshData) => {
        if (!isMountedRef.current) return;
        setFilterMeta({
          categories: freshData.categories || [],
          brands: freshData.brands || [],
          priceRange: freshData.priceRange || { min: 0, max: 1500000 },
        });
      },
    })
      .then(({ data }) => {
        if (!isMountedRef.current) return;
        setFilterMeta({
          categories: data.categories || [],
          brands: data.brands || [],
          priceRange: data.priceRange || { min: 0, max: 1500000 },
        });
      })
      .catch(() => {
        if (isMountedRef.current) {
          toast.error('Failed to load filters', { id: 'filters-load-error' });
        }
      })
      .finally(() => {
        if (isMountedRef.current) setFiltersLoaded(true);
      });
  }, []);

  const loadProducts = useCallback(
    (force = false) => {
      swrGet(
        '/products',
        { params: queryRequestParams },
        {
          ttlMs: 25000,
          force,
          onRevalidate: (freshData) => {
            if (!isMountedRef.current) return;
            setProductsState(freshData.products || []);
            setPaginationState(freshData.pagination);
            setLoadedQueryKey(currentQueryKey);
          },
        }
      )
        .then(({ data }) => {
          if (!isMountedRef.current) return;
          setProductsState(data.products || []);
          setPaginationState(data.pagination);
        })
        .catch((err) => {
          if (isMountedRef.current && !force) {
            toast.error(err.response?.data?.message || 'Failed to load products', {
              id: 'products-load-error',
            });
          }
        })
        .finally(() => {
          if (isMountedRef.current) setLoadedQueryKey(currentQueryKey);
        });
    },
    [queryRequestParams, currentQueryKey]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    loadFilters(false);
  }, [loadFilters]);

  useEffect(() => {
    loadProducts(false);
  }, [loadProducts]);

  useLiveCatalogRefresh(() => {
    loadProducts(true);
    loadFilters(true);
  });

  // --- Query Param Handlers ---
  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, val]) => {
      if (val === undefined || val === null || val === '') next.delete(key);
      else next.set(key, String(val));
    });
    if (resetPage) next.delete('page');
    setSearchParams(next);
  };

  const toggleCategorySlug = (slug) => {
    const updated = selectedCategories.includes(slug)
      ? selectedCategories.filter((s) => s !== slug)
      : [...selectedCategories, slug];
    updateParams({ category: updated.join(',') });
  };

  const toggleBrandName = (brandName) => {
    const updated = selectedBrands.includes(brandName)
      ? selectedBrands.filter((b) => b !== brandName)
      : [...selectedBrands, brandName];
    updateParams({ brand: updated.join(',') });
  };

  const applyPriceFilter = () => {
    updateParams({ minPrice: minPriceInput.trim(), maxPrice: maxPriceInput.trim() });
  };

  const handlePricePresetClick = (preset) => {
    const isAlreadyActive = minPriceParam === preset.min && maxPriceParam === preset.max;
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
    setOpenSections((prev) => ({ ...prev, [sectionKey]: !prev[sectionKey] }));
  };

  const handleClearAllFilters = () => {
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams(searchQuery ? { search: searchQuery } : {});
  };

  const matchedSingleCategory =
    selectedCategories.length === 1
      ? filterMeta.categories.find((c) => c.slug === selectedCategories[0]) || null
      : null;

  const hasUnknownCategory =
    filtersLoaded &&
    selectedCategories.length > 0 &&
    selectedCategories.some((slug) => !filterMeta.categories.some((c) => c.slug === slug));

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
            label: `â‚¹${minPriceParam ? Number(minPriceParam).toLocaleString('en-IN') : '0'} â€“ ${
              maxPriceParam ? `â‚¹${Number(maxPriceParam).toLocaleString('en-IN')}` : 'Max'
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

  const paginationItems = useMemo(
    () => buildPaginationItems(page, pagination.totalPages || 1),
    [page, pagination.totalPages]
  );

  const showingFrom =
    pagination.showingFrom ?? (products.length ? (page - 1) * CATALOG_PAGE_LIMIT + 1 : 0);
  const showingTo =
    pagination.showingTo ??
    (products.length ? (page - 1) * CATALOG_PAGE_LIMIT + products.length : 0);

  return (
    <div className="catalog-page">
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
              Search: &quot;{searchQuery}&quot;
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
        </div>
      </div>

      <div className="catalog-layout-grid">
        <CatalogFilterSidebar
          activeFilterCount={activeFilterChips.length}
          hasActiveFilters={hasActiveFilters}
          onClearAllFilters={handleClearAllFilters}
          openSections={openSections}
          toggleFilterSection={toggleFilterSection}
          filterMeta={filterMeta}
          selectedCategories={selectedCategories}
          toggleCategorySlug={toggleCategorySlug}
          minPriceParam={minPriceParam}
          maxPriceParam={maxPriceParam}
          minPriceInput={minPriceInput}
          setMinPriceInput={setMinPriceInput}
          maxPriceInput={maxPriceInput}
          setMaxPriceInput={setMaxPriceInput}
          applyPriceFilter={applyPriceFilter}
          onPricePresetClick={handlePricePresetClick}
          selectedBrands={selectedBrands}
          toggleBrandName={toggleBrandName}
          selectedTier={selectedTier}
          onSelectTier={(tier) => updateParams({ tier })}
        />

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
            <div aria-busy="true" aria-label="Loading robotics catalog">
              <TimelessLoader section label="Loading robotics catalog..." />
            </div>
          ) : products.length === 0 ? (
            <CatalogEmptyState
              hasUnknownCategory={hasUnknownCategory}
              selectedCategories={selectedCategories}
              filterCategories={filterMeta.categories}
              isOutOfRangePage={isOutOfRangePage}
              page={page}
              totalPages={pagination.totalPages}
              matchedSingleCategory={matchedSingleCategory}
              hasSecondaryFilters={hasSecondaryFilters}
              searchQuery={searchQuery}
              onResetToAllCatalog={handleResetToAllCatalog}
              onPageChange={handlePageChange}
              onClearSearchAndSecondaryFilters={handleClearSearchAndSecondaryFilters}
            />
          ) : (
            <div className="catalog-products-grid">
              {products.map((prod) => (
                <ProductCard key={prod._id} product={prod} />
              ))}
            </div>
          )}

          {!loading && !hasUnknownCategory && pagination.totalPages > 1 && products.length > 0 && (
            <CatalogPaginationBar
              showingFrom={showingFrom}
              showingTo={showingTo}
              totalProducts={pagination.totalProducts}
              page={page}
              totalPages={pagination.totalPages}
              paginationItems={paginationItems}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      </div>
    </div>
  );
}
