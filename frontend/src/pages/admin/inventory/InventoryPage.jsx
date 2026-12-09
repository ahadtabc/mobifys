import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, Minus, Plus, RotateCcw, Search } from 'lucide-react';
import axiosInstance from '../../../api/axiosInstance';
import OrbitLoader from '../../../components/common/OrbitLoader';
import PageLimitInput from '../../../components/common/PageLimitInput';
import '../../../styles/adminList.css';
import '../orders/OrdersPage.css';
import './InventoryPage.css';

const InventoryPage = () => {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({ totalSkus: 0, totalUnits: 0, lowStock: 0, outOfStock: 0 });
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    showingFrom: 0,
    showingTo: 0,
  });

  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  // Draft stock values keyed by row _id
  const [draftStocks, setDraftStocks] = useState({});
  const [savingRowId, setSavingRowId] = useState(null);

  useEffect(() => {
    axiosInstance
      .get('/admin/categories', { params: { page: 1, limit: 100 } })
      .then(({ data }) => setCategories(data.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get('/admin/inventory', {
        params: {
          page,
          limit,
          search: debouncedSearch,
          category: categoryFilter,
          stockStatus: stockFilter,
        },
      });
      const list = data.inventory || [];
      setItems(list);
      setStats(data.stats || { totalSkus: 0, totalUnits: 0, lowStock: 0, outOfStock: 0 });
      setPagination(data.pagination || { currentPage: 1, totalPages: 1, totalItems: 0 });

      const nextDrafts = {};
      list.forEach((row) => {
        nextDrafts[row._id] = row.stock;
      });
      setDraftStocks(nextDrafts);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, debouncedSearch, categoryFilter, stockFilter]);

  const handleDraftChange = (rowId, nextValue) => {
    const parsed = Math.max(0, Math.min(100000, parseInt(nextValue, 10) || 0));
    setDraftStocks((prev) => ({ ...prev, [rowId]: parsed }));
  };

  const handleSaveStock = async (row) => {
    const targetStock = Number(draftStocks[row._id]);
    if (!Number.isInteger(targetStock) || targetStock < 0) {
      toast.error('Enter a valid non-negative stock quantity');
      return;
    }

    setSavingRowId(row._id);
    try {
      await axiosInstance.patch('/admin/inventory/stock', {
        productId: row.productId,
        variantId: row.variantId || null,
        stock: targetStock,
      });
      toast.success(`Updated ${row.sku || row.productName} stock to ${targetStock}`);
      await fetchInventory();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update stock');
    } finally {
      setSavingRowId(null);
    }
  };

  const hasFilters =
    Boolean(debouncedSearch) || categoryFilter !== 'all' || stockFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCategoryFilter('all');
    setStockFilter('all');
    setPage(1);
  };

  return (
    <div className="admin-list-page">
      <div className="admin-list-header">
        <div>
          <h1>Inventory &amp; Stock Management</h1>
          <p>Monitor SKU stock levels across variants and apply instant restocks.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="inventory-stats-grid">
        <div className="admin-stat-box">
          <span>Active SKUs</span>
          <strong>{stats.totalSkus}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Total Units in Stock</span>
          <strong>{stats.totalUnits}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Low Stock (1–5)</span>
          <strong style={{ color: '#d97706' }}>{stats.lowStock}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Out of Stock (0)</span>
          <strong style={{ color: '#dc2626' }}>{stats.outOfStock}</strong>
        </div>
      </div>

      {/* Toolbar */}
      <div className="admin-list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="admin-search-input" style={{ flex: 1, minWidth: 230 }}>
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by Product, SKU, Brand, Color, or Tier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="admin-filter-select"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat._id} value={cat._id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          className="admin-filter-select"
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Stock Levels</option>
          <option value="in_stock">In Stock (&gt; 5)</option>
          <option value="low_stock">Low Stock (1–5)</option>
          <option value="out_of_stock">Out of Stock (0)</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={clearFilters}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <RotateCcw size={14} /> Clear
          </button>
        )}

        <PageLimitInput
          value={limit}
          onChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
        />
      </div>

      {/* Inventory Table */}
      <div className="admin-table-card">
        {loading ? (
          <OrbitLoader label="Loading inventory..." />
        ) : items.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
            No inventory items matched your filters.
          </div>
        ) : (
          <div className="admin-table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Variant</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Stock Control</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => {
                  const currentDraft = draftStocks[row._id] ?? row.stock;
                  const isDirty = Number(currentDraft) !== Number(row.stock);
                  const pillClass =
                    row.stock === 0
                      ? 'out-of-stock'
                      : row.stock <= 5
                        ? 'low-stock'
                        : 'in-stock';
                  const pillLabel =
                    row.stock === 0
                      ? 'Out of Stock'
                      : row.stock <= 5
                        ? 'Low Stock'
                        : 'In Stock';

                  return (
                    <tr key={row._id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {row.image && (
                            <img
                              src={row.image}
                              alt={row.productName}
                              style={{
                                width: 42,
                                height: 42,
                                objectFit: 'contain',
                                borderRadius: 8,
                                border: '1px solid #e2e8f0',
                                background: '#f8fafc',
                              }}
                            />
                          )}
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>
                              {row.productName}
                            </div>
                            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                              {row.brand}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="admin-order-id">{row.sku || '—'}</span>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>
                        {row.color && (
                          <span>
                            {row.hex && (
                              <span
                                className="inventory-color-dot"
                                style={{ backgroundColor: row.hex }}
                              />
                            )}
                            {row.color}
                          </span>
                        )}
                        {row.tier && (
                          <span style={{ color: '#64748b' }}>
                            {row.color ? ` • ${row.tier}` : row.tier}
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.85rem', color: '#475569' }}>
                        {row.category?.name || '—'}
                      </td>
                      <td>
                        <span className={`inventory-pill ${pillClass}`}>{pillLabel}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="inventory-stock-editor">
                          <button
                            type="button"
                            className="inventory-step-btn"
                            disabled={currentDraft <= 0 || savingRowId === row._id}
                            onClick={() => handleDraftChange(row._id, Number(currentDraft) - 1)}
                            title="Decrease stock"
                          >
                            <Minus size={13} />
                          </button>

                          <input
                            type="number"
                            min={0}
                            max={100000}
                            className="inventory-stock-input"
                            value={currentDraft}
                            onChange={(e) => handleDraftChange(row._id, e.target.value)}
                          />

                          <button
                            type="button"
                            className="inventory-step-btn"
                            disabled={savingRowId === row._id}
                            onClick={() => handleDraftChange(row._id, Number(currentDraft) + 1)}
                            title="Increase stock"
                          >
                            <Plus size={13} />
                          </button>

                          <button
                            type="button"
                            className="inventory-save-btn"
                            disabled={!isDirty || savingRowId === row._id}
                            onClick={() => handleSaveStock(row)}
                          >
                            <Check size={13} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                            {savingRowId === row._id ? '...' : 'Save'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && pagination.totalItems > 0 && (
          <div className="admin-pagination-bar">
            <span>
              Showing {pagination.showingFrom}–{pagination.showingTo} of {pagination.totalItems} SKUs
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <span style={{ alignSelf: 'center', fontSize: '0.85rem', fontWeight: 600 }}>
                Page {pagination.currentPage} / {pagination.totalPages}
              </span>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InventoryPage;