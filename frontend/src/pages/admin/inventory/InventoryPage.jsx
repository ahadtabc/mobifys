// Admin InventoryPage: monitor stock levels and update product/variant inventory counts

import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import { resolveColorHex } from '@/utils/colorSwatches';
import { getVariantImage } from '@/utils/productHelpers';
import InventorySummaryCards from './components/InventorySummaryCards';
import InventoryTable from './components/InventoryTable';
import '@/styles/adminList.css';
import '@/styles/pages/admin/inventory/InventoryPage.css';

const STOCK_FILTER_OPTIONS = [
  { value: 'all', label: 'All Stock Levels' },
  { value: 'in-stock', label: 'In Stock (> 5)' },
  { value: 'low-stock', label: 'Low Stock (1â€“5)' },
  { value: 'out-of-stock', label: 'Out of Stock (0)' },
];

const SORT_OPTIONS = [
  { value: 'stock_asc', label: 'Stock: Low to High' },
  { value: 'stock_desc', label: 'Stock: High to Low' },
  { value: 'latest', label: 'Newest First' },
  { value: 'name_asc', label: 'Name: Aâ€“Z' },
  { value: 'name_desc', label: 'Name: Zâ€“A' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

export default function InventoryPage() {
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    outOfStockCount: 0,
    lowStockCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [variantFilter, setVariantFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [sortBy, setSortBy] = useState('stock_asc');
  const [availableCategories, setAvailableCategories] = useState([]);
  const [availableTiers, setAvailableTiers] = useState([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [draftStocks, setDraftStocks] = useState({});
  const [savingKey, setSavingKey] = useState('');

  const fetchInventory = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const { data } = await axiosInstance.get('/admin/inventory', {
        params: {
          page,
          limit,
          search: appliedSearch,
          stockFilter,
          variant: variantFilter,
          category: categoryFilter,
          sort: sortBy,
        },
      });
      const list = data.products || [];
      setProducts(list);
      if (data.summary) setSummary(data.summary);
      if (data.filters?.categories) setAvailableCategories(data.filters.categories);
      if (data.filters?.tiers) setAvailableTiers(data.filters.tiers);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });

      const initialDrafts = {};
      list.forEach((product) => {
        if (Array.isArray(product.variants) && product.variants.length > 0) {
          product.variants.forEach((variant) => {
            initialDrafts[`${product._id}:${variant._id}`] = String(variant.stock ?? 0);
          });
        } else {
          initialDrafts[`${product._id}:base`] = String(product.stock ?? 0);
        }
      });
      setDraftStocks(initialDrafts);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load inventory');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page, limit, appliedSearch, stockFilter, variantFilter, categoryFilter, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInventory();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchInventory]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleReset = () => {
    setSearchInput('');
    setAppliedSearch('');
    setCategoryFilter('all');
    setVariantFilter('all');
    setStockFilter('all');
    setSortBy('stock_asc');
    setPage(1);
  };

  const handleStepStock = (rowKey, fallbackStock, delta) => {
    setDraftStocks((prev) => {
      const current = parseInt(prev[rowKey] ?? fallbackStock ?? 0, 10) || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [rowKey]: String(next) };
    });
  };

  const applyUpdatedProduct = useCallback((updatedProduct, updatedSummary) => {
    if (updatedSummary) {
      setSummary(updatedSummary);
    }
    if (!updatedProduct?._id) return;

    setProducts((prev) =>
      prev.map((item) =>
        item._id === updatedProduct._id
          ? {
              ...item,
              ...updatedProduct,
              category:
                updatedProduct.category && typeof updatedProduct.category === 'object'
                  ? updatedProduct.category
                  : item.category,
            }
          : item
      )
    );

    setDraftStocks((prev) => {
      const next = { ...prev };
      if (Array.isArray(updatedProduct.variants) && updatedProduct.variants.length > 0) {
        updatedProduct.variants.forEach((variant) => {
          next[`${updatedProduct._id}:${variant._id}`] = String(variant.stock ?? 0);
        });
      } else {
        next[`${updatedProduct._id}:base`] = String(updatedProduct.stock ?? 0);
      }
      return next;
    });
  }, []);

  const handleSaveStock = async (productId, variantId = null) => {
    const key = `${productId}:${variantId || 'base'}`;
    const parsed = Number(draftStocks[key]);

    if (!Number.isInteger(parsed) || parsed < 0) {
      return toast.error('Stock must be a non-negative whole number');
    }

    try {
      setSavingKey(key);
      const { data } = await axiosInstance.patch(`/admin/inventory/${productId}/stock`, {
        variantId,
        stock: parsed,
      });
      toast.success(data.message || 'Stock updated');
      if (data?.product) {
        applyUpdatedProduct(data.product, data.summary);
      } else {
        await fetchInventory({ silent: true }).catch(() => {});
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update stock');
    } finally {
      setSavingKey('');
    }
  };

  const categoryOptions = [
    { value: 'all', label: 'All Categories' },
    ...availableCategories.map((c) => ({ value: c._id, label: c.name })),
  ];

  const variantOptions = [
    { value: 'all', label: 'All Variants' },
    ...availableTiers.map((t) => ({ value: t, label: t })),
  ];

  const displayedRows = products.flatMap((product) => {
    const hasVariants = Array.isArray(product.variants) && product.variants.length > 0;
    const rows = hasVariants
      ? product.variants.map((variant) => ({
          rowKey: `${product._id}:${variant._id}`,
          product,
          variant,
          rowImage: getVariantImage(product, variant),
          colorHex: variant.hex || (variant.color ? resolveColorHex(variant.color) : ''),
          stockValue: variant.stock ?? 0,
          skuLabel: variant.sku || product.sku || 'â€”',
          variantLabel: [variant.color, variant.tier].filter(Boolean).join(' â€¢ '),
        }))
      : [
          {
            rowKey: `${product._id}:base`,
            product,
            variant: null,
            rowImage: product.images?.[0] || '',
            colorHex: '',
            stockValue: product.stock ?? 0,
            skuLabel: product.sku || 'â€”',
            variantLabel: 'Base Product',
          },
        ];

    const filtered = rows.filter((row) => {
      if (variantFilter !== 'all') {
        const rowTier = String(row.variant?.tier || '').trim().toLowerCase();
        if (rowTier !== variantFilter.trim().toLowerCase()) return false;
      }
      return true;
    });

    if (sortBy === 'stock_asc') {
      filtered.sort((a, b) => Number(a.stockValue) - Number(b.stockValue));
    } else if (sortBy === 'stock_desc') {
      filtered.sort((a, b) => Number(b.stockValue) - Number(a.stockValue));
    }

    return filtered;
  });

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    categoryFilter !== 'all' ||
    variantFilter !== 'all' ||
    stockFilter !== 'all' ||
    sortBy !== 'stock_asc';

  const showingFrom = pagination.total === 0 ? 0 : (page - 1) * limit + 1;
  const showingTo = Math.min(page * limit, pagination.total);

  return (
    <div className="categories-page">
      <div className="categories-header-row">
        <div>
          <h1>Inventory</h1>
          <p>
            Monitor stock levels across products and variants, and adjust availability in real time.
          </p>
        </div>
      </div>

      <InventorySummaryCards
        summary={summary}
        stockFilter={stockFilter}
        onSelectStockFilter={(nextFilter) => {
          setStockFilter(nextFilter);
          setPage(1);
        }}
      />

      <div className="categories-toolbar inv-toolbar">
        <form onSubmit={handleSearchSubmit} className="categories-search-group">
          <div className="categories-search-box">
            <Search size={15} className="categories-search-icon" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, SKU, or brand..."
              className="categories-search-input"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  if (appliedSearch) {
                    setAppliedSearch('');
                    setPage(1);
                  }
                }}
                className="categories-clear-btn"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button type="submit" className="btn-search-submit">
            Search
          </button>
        </form>

        <div className="categories-filter-group">
          <MobifysSelect
            id="inventory-category-filter"
            className="categories-filter-select"
            value={categoryFilter}
            onChange={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
            options={categoryOptions}
            prefix="Category:"
            align="right"
            ariaLabel="Filter inventory by category"
          />

          <MobifysSelect
            id="inventory-variant-filter"
            className="categories-filter-select"
            value={variantFilter}
            onChange={(val) => {
              setVariantFilter(val);
              setPage(1);
            }}
            options={variantOptions}
            prefix="Variant:"
            ariaLabel="Filter inventory by variant"
          />

          <MobifysSelect
            id="inventory-stock-filter"
            className="categories-filter-select"
            value={stockFilter}
            onChange={(val) => {
              setStockFilter(val);
              setPage(1);
            }}
            options={STOCK_FILTER_OPTIONS}
            prefix="Stock:"
            ariaLabel="Filter inventory by stock"
          />

          <MobifysSelect
            id="inventory-sort-filter"
            className="categories-filter-select"
            value={sortBy}
            onChange={(val) => {
              setSortBy(val);
              setPage(1);
            }}
            options={SORT_OPTIONS}
            prefix="Sort:"
            align="right"
            ariaLabel="Sort inventory products"
          />

          {hasActiveFilters && (
            <button type="button" onClick={handleReset} className="btn-reset-filters">
              <RotateCcw size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      <InventoryTable
        loading={loading}
        displayedRows={displayedRows}
        draftStocks={draftStocks}
        setDraftStocks={setDraftStocks}
        savingKey={savingKey}
        onStepStock={handleStepStock}
        onSaveStock={handleSaveStock}
        showingFrom={showingFrom}
        showingTo={showingTo}
        page={page}
        setPage={setPage}
        limit={limit}
        setLimit={setLimit}
        pagination={pagination}
      />
    </div>
  );
}
