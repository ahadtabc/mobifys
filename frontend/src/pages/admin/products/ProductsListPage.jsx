// ProductsList: admin product catalog table with filters and actions

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import {
  Search,
  X,
  RotateCcw,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Flame,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import DealOfTheDayModal from '@/components/admin/modals/DealOfTheDayModal';
import MobifysSelect from '@/components/common/MobifysSelect';
import PageLimitInput from '@/components/common/PageLimitInput';
import '@/styles/adminList.css';
import './ProductsListPage.css';

export default function ProductsList() {
  // --- State ---
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalProducts: 0,
    showingFrom: 0,
    showingTo: 0,
  });
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmDeleteChecked, setConfirmDeleteChecked] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDealsModal, setShowDealsModal] = useState(false);

  const { register, control, handleSubmit, reset } = useForm({
    defaultValues: { search: '' },
  });
  const watchedSearch = useWatch({ control, name: 'search', defaultValue: '' });

  // --- Effects ---
  useEffect(() => {
    axiosInstance
      .get('/admin/categories', { params: { limit: 100 } })
      .then(({ data }) => setCategories(data.categories || []))
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/products', {
      params: {
        search: appliedSearch,
        category: categoryFilter,
        stockStatus: stockFilter,
        page,
        limit,
      },
    });
    return data;
  }, [appliedSearch, categoryFilter, stockFilter, page, limit]);

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((data) => {
        if (!active) return;
        setProducts(data.products || []);
        setPagination(data.pagination);
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load products');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchProducts]);

  // --- Handlers ---
  const reloadProducts = async () => {
    try {
      setLoading(true);
      const data = await fetchProducts();
      setProducts(data.products || []);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Refresh failed');
    } finally {
      setLoading(false);
    }
  };

  const onSearchSubmit = handleSubmit(({ search }) => {
    setPage(1);
    setAppliedSearch(search.trim());
  });

  const handleClearSearch = () => {
    reset({ search: '' });
    setAppliedSearch('');
    setPage(1);
  };

  const handleResetAll = () => {
    reset({ search: '' });
    setAppliedSearch('');
    setCategoryFilter('all');
    setStockFilter('all');
    setPage(1);
  };

  const handleToggleStatus = async (prod) => {
    try {
      setTogglingId(prod._id);
      const { data } = await axiosInstance.patch(`/admin/products/${prod._id}/toggle-status`);
      toast.success(data.message);
      await reloadProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update product status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !confirmDeleteChecked) return;
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(`/admin/products/${deleteTarget._id}`);
      toast.success(data.message);
      setDeleteTarget(null);
      setConfirmDeleteChecked(false);
      await reloadProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  const renderStockPill = (stock) => {
    if (stock <= 0) {
      return <span className="stock-badge-pill out-stock">• Out of Stock</span>;
    }
    if (stock <= 5) {
      return <span className="stock-badge-pill low-stock">• Low Stock</span>;
    }
    return <span className="stock-badge-pill in-stock">• In Stock</span>;
  };

  // --- Render ---
  return (
    <div className="categories-page">
      {/* Header */}
      <div className="categories-header-row">
        <div>
          <h1>Products</h1>
          <p>Manage autonomous hardware inventory, colorways, unit allocation, and pricing.</p>
        </div>
        <div className="products-header-actions">
          <button
            type="button"
            onClick={() => setShowDealsModal(true)}
            className="btn-deal-manager"
          >
            <Flame size={15} /> Deal of the Day
          </button>
          <Link to="/admin/products/new" className="btn-add-category">
            <Plus size={15} /> Add Product
          </Link>
        </div>
      </div>

      {/* Toolbar */}
      <div className="categories-toolbar">
        <div className="categories-search-group">
          <form onSubmit={onSearchSubmit} className="categories-search-box">
            <Search className="categories-search-icon" size={16} />
            <input
              type="text"
              placeholder="Search robot by name, brand, or SKU..."
              className="categories-search-input"
              {...register('search')}
            />
            {(watchedSearch || appliedSearch) && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="categories-clear-btn"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </form>
          <button type="button" onClick={onSearchSubmit} className="btn-search-submit">
            Search
          </button>
        </div>

        <div className="categories-filter-group">
          <MobifysSelect
            id="product-category-filter"
            className="categories-filter-select"
            value={categoryFilter}
            onChange={(nextCategory) => {
              setCategoryFilter(nextCategory);
              setPage(1);
            }}
            prefix="Category:"
            align="right"
            ariaLabel="Filter products by category"
            options={[
              { value: 'all', label: 'All Categories' },
              ...categories.map((cat) => ({
                value: cat._id,
                label: cat.name,
              })),
            ]}
          />

          <MobifysSelect
            id="product-stock-filter"
            className="categories-filter-select"
            value={stockFilter}
            onChange={(nextStock) => {
              setStockFilter(nextStock);
              setPage(1);
            }}
            prefix="Stock:"
            align="right"
            ariaLabel="Filter products by stock status"
            options={[
              { value: 'all', label: 'All Stock Status' },
              { value: 'in_stock', label: 'In Stock (>5)' },
              { value: 'low_stock', label: 'Low Stock (1–5)' },
              { value: 'out_of_stock', label: 'Out of Stock (0)' },
            ]}
          />

          <button type="button" onClick={handleResetAll} className="btn-reset-filters">
            <RotateCcw size={13} /> Reset
          </button>
        </div>
      </div>

      {/* Product Table */}
      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Product &amp; Hardware</th>
                <th>SKU</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    No products found.
                  </td>
                </tr>
              ) : (
                products.map((prod) => (
                  <tr key={prod._id}>
                    <td>
                      <div className="product-table-cell">
                        <img
                          src={prod.images?.[0] || ''}
                          alt={prod.name}
                          className="product-thumb-img"
                        />
                        <div>
                          <div className="product-title-line">
                            <strong>{prod.name}</strong>
                            <span className="product-cat-badge">
                              {[prod.brand, prod.category?.name].filter(Boolean).join(' • ')}
                            </span>
                          </div>
                          <div className="product-variant-sub">
                            {prod.variants?.length
                              ? `${prod.variants.length} Variants configured`
                              : `${prod.images?.length || 0} Gallery Images`}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="slug-pill">{prod.sku}</span>
                    </td>

                    <td>
                      <strong>₹{prod.salePrice?.toLocaleString('en-IN')}</strong>
                      {prod.regularPrice > prod.salePrice && (
                        <div
                          style={{
                            fontSize: '11px',
                            color: '#9ca3af',
                            textDecoration: 'line-through',
                          }}
                        >
                          ₹{prod.regularPrice?.toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>

                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <strong>{prod.stock}</strong>
                        {renderStockPill(prod.stock)}
                      </div>
                    </td>

                    <td>
                      <div className="status-switch-wrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={prod.isListed}
                          disabled={togglingId === prod._id}
                          onClick={() => handleToggleStatus(prod)}
                          className={`switch-toggle ${prod.isListed ? 'is-on' : ''}`}
                        >
                          <span className="switch-knob" />
                        </button>
                        <span
                          className={`status-label-text ${prod.isListed ? 'active' : 'inactive'}`}
                        >
                          • {prod.isListed ? 'Active' : 'Draft'}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="category-actions">
                        <Link
                          to={`/admin/products/edit/${prod._id}`}
                          className="cat-action-btn"
                          title="Edit Product"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(prod);
                            setConfirmDeleteChecked(false);
                          }}
                          className="cat-action-btn delete"
                          title="Delete Product"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="categories-footer">
          <div className="categories-footer-left">
            <div>
              Showing <strong>{pagination.showingFrom}</strong>–
              <strong>{pagination.showingTo}</strong> of{' '}
              <strong>{pagination.totalProducts}</strong> products
            </div>
            <span className="footer-limit-dot" aria-hidden="true">•</span>
            <PageLimitInput
              id="products-page-limit"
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
              className="cat-page-nav-btn"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={page === pageNum ? 'page-btn active' : 'page-btn'}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              className="cat-page-nav-btn"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Modal */}
      {deleteTarget && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="block-modal-card" style={{ maxWidth: '420px' }} role="dialog" aria-modal="true">
            <div className="block-modal-icon">
              <Trash2 size={22} />
            </div>
            <h2>Delete Product Unit</h2>
            <div className="delete-confirm-warning">
              Are you sure you want to remove <strong>{deleteTarget.name}</strong> ({deleteTarget.sku}) from the marketplace catalog?
            </div>
            <label className="delete-confirm-checkbox">
              <input
                type="checkbox"
                checked={confirmDeleteChecked}
                onChange={(e) => setConfirmDeleteChecked(e.target.checked)}
              />
              <span>I confirm removal of this hardware unit.</span>
            </label>
            <div className="block-modal-actions">
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="block-modal-confirm"
                style={{ backgroundColor: '#dc2626', borderColor: '#dc2626' }}
                onClick={handleConfirmDelete}
                disabled={deleting || !confirmDeleteChecked}
              >
                {deleting ? 'Deleting...' : 'Delete Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deals Modal */}
      <DealOfTheDayModal
        isOpen={showDealsModal}
        onClose={() => setShowDealsModal(false)}
      />
    </div>
  );
}