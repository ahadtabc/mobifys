// Admin InventoryPage: monitor stock levels and update product/variant inventory counts

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  ChevronLeft,
  ChevronRight,
  PackageX,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import PageLimitInput from '@/components/common/PageLimitInput';
import '@/styles/adminList.css';

const STOCK_FILTER_OPTIONS = [
  { value: 'all', label: 'All Stock Levels' },
  { value: 'in-stock', label: 'In Stock (> 5)' },
  { value: 'low-stock', label: 'Low Stock (1–5)' },
  { value: 'out-of-stock', label: 'Out of Stock (0)' },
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
  const [stockFilter, setStockFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });

  // Track draft stock inputs keyed by `${productId}:${variantId || 'base'}`
  const [draftStocks, setDraftStocks] = useState({});
  const [savingKey, setSavingKey] = useState('');

  const fetchInventory = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await axiosInstance.get('/admin/inventory', {
        params: {
          page,
          limit,
          search: appliedSearch,
          stockFilter,
        },
      });
      const list = data.products || [];
      setProducts(list);
      if (data.summary) setSummary(data.summary);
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
      setLoading(false);
    }
  }, [page, limit, appliedSearch, stockFilter]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleReset = () => {
    setSearchInput('');
    setAppliedSearch('');
    setStockFilter('all');
    setPage(1);
  };

  const handleSaveStock = async (productId, variantId = null) => {
    const key = `${productId}:${variantId || 'base'}`;
    const rawVal = draftStocks[key];
    const parsed = Number(rawVal);

    if (!Number.isInteger(parsed) || parsed < 0) {
      toast.error('Stock must be a non-negative whole number');
      return;
    }

    try {
      setSavingKey(key);
      const { data } = await axiosInstance.patch(`/admin/inventory/${productId}/stock`, {
        variantId,
        stock: parsed,
      });
      toast.success(data.message || 'Stock updated');
      fetchInventory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update stock');
    } finally {
      setSavingKey('');
    }
  };

  const getStockBadge = (stockValue) => {
    const qty = Number(stockValue) || 0;
    if (qty <= 0) {
      return { label: 'Out of Stock', className: 'blocked' };
    }
    if (qty <= 5) {
      return { label: 'Low Stock', className: 'inactive' };
    }
    return { label: 'In Stock', className: 'active' };
  };

  const showingFrom = pagination.total === 0 ? 0 : (page - 1) * limit + 1;
  const showingTo = Math.min(page * limit, pagination.total);

  return (
    <div className="categories-page">
      <div className="categories-header-row">
        <div>
          <h1>Inventory &amp; Stock Management</h1>
          <p>Monitor stock levels across products and variants, and adjust availability in real time.</p>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setStockFilter('all');
            setPage(1);
          }}
          className="categories-table-card"
          style={{
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            textAlign: 'left',
            cursor: 'pointer',
            borderColor: stockFilter === 'all' ? '#ff5722' : undefined,
          }}
        >
          <div className="category-icon-box">
            <Boxes size={18} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 600 }}>Total Products</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#111827' }}>
              {summary.totalProducts}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStockFilter('low-stock');
            setPage(1);
          }}
          className="categories-table-card"
          style={{
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            textAlign: 'left',
            cursor: 'pointer',
            borderColor: stockFilter === 'low-stock' ? '#f59e0b' : undefined,
          }}
        >
          <div
            className="category-icon-box"
            style={{ backgroundColor: '#fef3c7', color: '#d97706', borderColor: '#fde68a' }}
          >
            <AlertTriangle size={18} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 600 }}>Low Stock (1–5)</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#d97706' }}>
              {summary.lowStockCount}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStockFilter('out-of-stock');
            setPage(1);
          }}
          className="categories-table-card"
          style={{
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            textAlign: 'left',
            cursor: 'pointer',
            borderColor: stockFilter === 'out-of-stock' ? '#dc2626' : undefined,
          }}
        >
          <div
            className="category-icon-box"
            style={{ backgroundColor: '#fee2e2', color: '#dc2626', borderColor: '#fecaca' }}
          >
            <PackageX size={18} />
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#6b7280', fontWeight: 600 }}>Out of Stock (0)</div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#dc2626' }}>
              {summary.outOfStockCount}
            </div>
          </div>
        </button>
      </div>

      {/* Toolbar */}
      <div className="categories-toolbar">
        <form onSubmit={handleSearchSubmit} className="categories-search-group">
          <div className="categories-search-box">
            <Search size={15} className="categories-search-icon" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search product name, SKU, or brand..."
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

          {(appliedSearch || stockFilter !== 'all') && (
            <button type="button" onClick={handleReset} className="btn-reset-filters">
              <RotateCcw size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Variant / SKU</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Update Stock</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    Loading inventory...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    No products match your inventory filter.
                  </td>
                </tr>
              ) : (
                products.flatMap((product) => {
                  const hasVariants =
                    Array.isArray(product.variants) && product.variants.length > 0;
                  const rows = hasVariants
                    ? product.variants.map((variant) => ({
                        rowKey: `${product._id}:${variant._id}`,
                        product,
                        variant,
                        stockValue: variant.stock ?? 0,
                        skuLabel: variant.sku || product.sku || '—',
                        variantLabel: [variant.color, variant.tier]
                          .filter(Boolean)
                          .join(' • '),
                      }))
                    : [
                        {
                          rowKey: `${product._id}:base`,
                          product,
                          variant: null,
                          stockValue: product.stock ?? 0,
                          skuLabel: product.sku || '—',
                          variantLabel: 'Base Product',
                        },
                      ];

                  return rows.map((row) => {
                    const badge = getStockBadge(row.stockValue);
                    const isSaving = savingKey === row.rowKey;

                    return (
                      <tr key={row.rowKey}>
                        <td>
                          <div className="category-name-cell">
                            {row.product.images?.[0] && (
                              <div className="category-icon-box" style={{ backgroundColor: '#fff' }}>
                                <img src={row.product.images[0]} alt={row.product.name} />
                              </div>
                            )}
                            <div>
                              <div className="category-title">{row.product.name}</div>
                              <div className="category-desc">
                                ₹{Number(row.variant?.salePrice || row.product.salePrice || 0).toLocaleString('en-IN')}
                                {row.product.brand ? ` • ${row.product.brand}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td>{row.product.category?.name || '—'}</td>

                        <td>
                          <div style={{ fontWeight: 600, color: '#374151' }}>
                            {row.variantLabel}
                          </div>
                          <span className="slug-pill" style={{ marginTop: '4px' }}>
                            {row.skuLabel}
                          </span>
                        </td>

                        <td>
                          <span className={`cat-status-pill ${badge.className}`}>
                            <span className="cat-status-dot" />
                            {badge.label} ({row.stockValue})
                          </span>
                        </td>

                        <td style={{ textAlign: 'right' }}>
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={draftStocks[row.rowKey] ?? String(row.stockValue)}
                              onChange={(e) =>
                                setDraftStocks((prev) => ({
                                  ...prev,
                                  [row.rowKey]: e.target.value,
                                }))
                              }
                              aria-label={`Stock for ${row.product.name}`}
                              className="categories-select"
                              style={{ width: '82px', height: '34px', padding: '0 10px' }}
                            />
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleSaveStock(row.product._id, row.variant?._id || null)
                              }
                              className="btn-search-submit"
                              style={{ height: '34px', padding: '0 12px', gap: '5px' }}
                            >
                              <Save size={13} />
                              {isSaving ? 'Saving...' : 'Save'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="categories-footer">
          <div className="categories-footer-left">
            <span>
              Showing {showingFrom}–{showingTo} of {pagination.total} products
            </span>
            <span className="footer-limit-dot">•</span>
            <PageLimitInput
              id="admin-inventory-limit"
              value={limit}
              onChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          </div>

          <div className="categories-footer-right">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cat-page-nav-btn"
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
              .slice(Math.max(0, page - 3), page + 2)
              .map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  className={`page-btn ${page === pageNum ? 'active' : ''}`}
                >
                  {pageNum}
                </button>
              ))}
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="cat-page-nav-btn"
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}