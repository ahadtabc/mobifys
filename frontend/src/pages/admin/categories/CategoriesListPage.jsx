// Categories List Page: paginated admin view for managing product categories
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import {
  Search,
  X,
  RotateCcw,
  Plus,
  Eye,
  Pencil,
  Trash2,
  FolderTree,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import PageLimitInput from '@/components/common/PageLimitInput';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';

export default function CategoriesList() {
  // --- State ---
  const [categories, setCategories] = useState([]);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalCategories: 0,
    showingFrom: 0,
    showingTo: 0,
  });
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { register, control, handleSubmit, reset } = useForm({
    defaultValues: { search: '' },
  });
  const watchedSearch = useWatch({ control, name: 'search', defaultValue: '' });

  // --- Effects ---
  const fetchCategories = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/categories', {
      params: {
        search: appliedSearch,
        status: statusFilter,
        page,
        limit,
      },
    });
    return data;
  }, [appliedSearch, statusFilter, page, limit]);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories);
        setPagination(data.pagination);
        if (data.stats) setStats(data.stats);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load categories');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchCategories]);

  // --- Handlers ---
  const handleSearchSubmit = handleSubmit(({ search }) => {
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
    setStatusFilter('all');
    setPage(1);
  };

  const handleToggleStatus = async (category) => {
    try {
      setTogglingId(category._id);
      const { data } = await axiosInstance.patch(
        `/admin/categories/${category._id}/toggle-status`
      );
      toast.success(data.message);
      const refreshed = await fetchCategories();
      setCategories(refreshed.categories);
      setPagination(refreshed.pagination);
      if (refreshed.stats) setStats(refreshed.stats);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(`/admin/categories/${deleteTarget._id}`);
      toast.success(data.message);
      setDeleteTarget(null);
      setLoading(true);
      const refreshed = await fetchCategories();
      setCategories(refreshed.categories);
      setPagination(refreshed.pagination);
      if (refreshed.stats) setStats(refreshed.stats);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete category');
    } finally {
      setDeleting(false);
      setLoading(false);
    }
  };

  // --- Render ---
  return (
    <div className="categories-page">
      {/* Header */}
      <div className="categories-header-row">
        <div>
          <h1>Categories</h1>
          <p>Organize catalog taxonomy, navigation structures, and catalog visibility</p>
        </div>
        <Link to="/admin/categories/new" className="btn-add-category">
          <Plus size={15} /> Add Category
        </Link>
      </div>

      {/* Toolbar */}
      <div className="categories-toolbar">
        <div className="categories-search-group">
          <form onSubmit={handleSearchSubmit} className="categories-search-box">
            <Search className="categories-search-icon" size={16} />
            <input
              type="text"
              placeholder="Search categories by name, slug, or keyword..."
              className="categories-search-input"
              {...register('search')}
            />
            {(watchedSearch || appliedSearch) && (
              <button
                type="button"
                onClick={handleClearSearch}
                title="Clear search"
                className="categories-clear-btn"
              >
                <X size={14} />
              </button>
            )}
          </form>
          <button type="button" onClick={handleSearchSubmit} className="btn-search-submit">
            Search
          </button>
        </div>

        <div className="categories-filter-group">
          <MobifysSelect
            id="category-status-filter"
            className="categories-filter-select"
            value={statusFilter}
            onChange={(nextStatus) => {
              setStatusFilter(nextStatus);
              setPage(1);
            }}
            prefix="Status:"
            align="right"
            ariaLabel="Filter categories by status"
            options={[
              { value: 'all', label: `All Statuses (${stats.total})` },
              { value: 'active', label: `Active (${stats.active})` },
              { value: 'inactive', label: `Inactive (${stats.inactive})` },
            ]}
          />

          <button type="button" onClick={handleResetAll} className="btn-reset-filters">
            <RotateCcw size={13} /> Reset
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Products</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    Loading categories...
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    No categories found.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat._id}>
                    <td>
                      <div className="category-name-cell">
                        <div className="category-icon-box">
                          {cat.image ? (
                            <img src={cat.image} alt={cat.name} />
                          ) : (
                            <FolderTree size={18} />
                          )}
                        </div>
                        <div>
                          <div className="category-title">{cat.name}</div>
                          <div className="category-desc">
                            {cat.description || 'No description added'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="slug-pill">/{cat.slug}</span>
                    </td>

                    <td>
                      <span className="items-count-pill">
                        {cat.productCount} {cat.productCount === 1 ? 'item' : 'items'}
                      </span>
                    </td>

                    <td>
                      <div className="status-switch-wrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={cat.isListed}
                          disabled={togglingId === cat._id}
                          onClick={() => handleToggleStatus(cat)}
                          className={`switch-toggle ${cat.isListed ? 'is-on' : ''}`}
                        >
                          <span className="switch-knob" />
                        </button>
                        <span
                          className={`status-label-text ${
                            cat.isListed ? 'active' : 'inactive'
                          }`}
                        >
                          • {cat.isListed ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="category-actions">
                        <Link
                          to={`/admin/categories/${cat._id}`}
                          title="View Category"
                          className="cat-action-btn"
                        >
                          <Eye size={16} />
                        </Link>
                        <Link
                          to={`/admin/categories/edit/${cat._id}`}
                          title="Edit Category"
                          className="cat-action-btn"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cat)}
                          title="Delete Category"
                          className="cat-action-btn delete"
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
              <strong>{pagination.totalCategories}</strong> categories
            </div>
            <span className="footer-limit-dot" aria-hidden="true">•</span>
            <PageLimitInput
              id="categories-page-limit"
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
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="cat-page-nav-btn"
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal */}
      {deleteTarget && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="block-modal-card" role="dialog" aria-modal="true">
            <div className="block-modal-icon">
              <Trash2 size={22} />
            </div>
            <h2>Delete {deleteTarget.name}?</h2>
            <p>
              This category will be removed from the storefront and admin catalog (soft delete).
            </p>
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
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}