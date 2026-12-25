// Categories List Page: paginated admin view for managing product categories
import { useState, useCallback } from 'react';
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
  Ban,
  CheckCircle,
  ShieldCheck,
  FolderTree,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import TimelessLoader from '@/components/common/TimelessLoader';
import PageLimitInput from '@/components/common/PageLimitInput';
import StatusSegmentedToggle from '@/components/common/StatusSegmentedToggle';
import useAdminListLoader from '@/hooks/useAdminListLoader';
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
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0, blocked: 0 });
  const [togglingId, setTogglingId] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blocking, setBlocking] = useState(false);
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

  const applyCategoriesResponse = useCallback((data) => {
    setCategories(data.categories);
    setPagination(data.pagination);
    if (data.stats) setStats(data.stats);
  }, []);

  const { loading, setLoading } = useAdminListLoader({
    fetchPage: fetchCategories,
    applyData: applyCategoriesResponse,
    errorMessage: 'Failed to load categories',
  });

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
    if (togglingId) return;
    const previous = category.isListed;
    const next = !previous;
    const applyStatsDelta = (listed) =>
      setStats((prev) => ({
        ...prev,
        active: prev.active + (listed ? 1 : -1),
        inactive: prev.inactive + (listed ? -1 : 1),
      }));
    setTogglingId(category._id);
    // Optimistic update: flip in place, no refetch/loader flash.
    setCategories((prev) =>
      prev.map((c) => (c._id === category._id ? { ...c, isListed: next } : c))
    );
    applyStatsDelta(next);
    try {
      const { data } = await axiosInstance.patch(
        `/admin/categories/${category._id}/toggle-status`
      );
      toast.success(data.message);
      window.dispatchEvent(new Event('categories-updated'));
    } catch (err) {
      setCategories((prev) =>
        prev.map((c) => (c._id === category._id ? { ...c, isListed: previous } : c))
      );
      applyStatsDelta(previous);
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmToggleBlock = async () => {
    if (!blockTarget) return;
    const target = blockTarget;
    const becomingBlocked = !target.isBlocked;
    const applyBlockDelta = (blocked) =>
      setStats((prev) => ({
        ...prev,
        blocked: prev.blocked + (blocked ? 1 : -1),
        active: prev.active + (target.isListed ? (blocked ? -1 : 1) : 0),
      }));
    setBlocking(true);
    // Optimistic update: flip in place, no refetch/loader flash.
    setCategories((prev) =>
      prev.map((c) => (c._id === target._id ? { ...c, isBlocked: becomingBlocked } : c))
    );
    applyBlockDelta(becomingBlocked);
    try {
      const { data } = await axiosInstance.patch(
        `/admin/categories/${target._id}/toggle-block`
      );
      toast.success(data.message);
      setBlockTarget(null);
      window.dispatchEvent(new Event('categories-updated'));
    } catch (err) {
      setCategories((prev) =>
        prev.map((c) => (c._id === target._id ? { ...c, isBlocked: target.isBlocked } : c))
      );
      applyBlockDelta(target.isBlocked);
      toast.error(err.response?.data?.message || 'Failed to update category block status');
    } finally {
      setBlocking(false);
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
      window.dispatchEvent(new Event('categories-updated'));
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
              { value: 'blocked', label: `Blocked (${stats.blocked || 0})` },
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
                    <TimelessLoader size="md" label="Loading categories..." />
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
                      {cat.isBlocked ? (
                        <span className="cat-status-pill blocked">
                          Blocked
                        </span>
                      ) : (
                        <StatusSegmentedToggle
                          isOn={cat.isListed}
                          disabled={togglingId === cat._id}
                          onToggle={() => handleToggleStatus(cat)}
                          ariaLabel={`Listing status for ${cat.name}`}
                        />
                      )}
                    </td>

                    <td>
                      <div className="category-actions">
                        <Link
                          to={`/admin/categories/${cat._id}`}
                          state={{ breadcrumbLabel: cat.name }}
                          title="View Category"
                          className="cat-action-btn"
                        >
                          <Eye size={16} />
                        </Link>
                        <Link
                          to={`/admin/categories/edit/${cat._id}`}
                          state={{ breadcrumbLabel: cat.name }}
                          title="Edit Category"
                          className="cat-action-btn edit"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setBlockTarget(cat)}
                          title={cat.isBlocked ? 'Unblock Category' : 'Block Category'}
                          aria-label={cat.isBlocked ? `Unblock ${cat.name}` : `Block ${cat.name}`}
                          className={`cat-action-btn ${cat.isBlocked ? 'unblock' : 'block'}`}
                        >
                          {cat.isBlocked ? <CheckCircle size={15} /> : <Ban size={15} />}
                        </button>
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

      {/* Block / Unblock Modal */}
      {blockTarget && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !blocking) setBlockTarget(null);
          }}
        >
          <div className="block-modal-card" role="dialog" aria-modal="true">
            <div className="block-modal-icon">
              {blockTarget.isBlocked ? <ShieldCheck size={23} /> : <Ban size={23} />}
            </div>
            <h2>
              {blockTarget.isBlocked
                ? `Unblock ${blockTarget.name}?`
                : `Block ${blockTarget.name}?`}
            </h2>
            <p>
              {blockTarget.isBlocked
                ? 'This category and its listed products will become visible on the storefront again.'
                : 'This category and all products under it will be hidden from the storefront and blocked from purchase.'}
            </p>
            <div className="block-modal-actions">
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setBlockTarget(null)}
                disabled={blocking}
              >
                Cancel
              </button>
              <button
                type="button"
                className="block-modal-confirm"
                onClick={handleConfirmToggleBlock}
                disabled={blocking}
              >
                {blocking ? 'Processing...' : blockTarget.isBlocked ? 'Unblock' : 'Block'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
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