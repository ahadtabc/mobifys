// Brands List Page: paginated admin view for managing product brands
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
  Award,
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

const SORT_OPTIONS = [
  { value: 'latest', label: 'Latest Added' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name_asc', label: 'Name (A–Z)' },
  { value: 'name_desc', label: 'Name (Z–A)' },
  { value: 'products_desc', label: 'Most Products' },
  { value: 'products_asc', label: 'Fewest Products' },
];

export default function BrandsListPage() {
  // --- State ---
  const [brands, setBrands] = useState([]);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('latest');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalBrands: 0,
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
  const fetchBrands = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/brands', {
      params: {
        search: appliedSearch,
        status: statusFilter,
        category: categoryFilter,
        sort: sortBy,
        page,
        limit,
      },
    });
    return data;
  }, [appliedSearch, statusFilter, categoryFilter, sortBy, page, limit]);

  const applyBrandsResponse = useCallback((data) => {
    setBrands(data.brands || []);
    setPagination(
      data.pagination || {
        currentPage: 1,
        totalPages: 1,
        totalBrands: 0,
        showingFrom: 0,
        showingTo: 0,
      }
    );
    if (data.filters?.categories) {
      setCategoryOptions(data.filters.categories);
    }
    if (data.stats) setStats(data.stats);
  }, []);

  const { loading, reload } = useAdminListLoader({
    fetchPage: fetchBrands,
    applyData: applyBrandsResponse,
    errorMessage: 'Failed to load brands',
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
    setCategoryFilter('all');
    setSortBy('latest');
    setPage(1);
  };

  const handleToggleStatus = async (brand) => {
    if (togglingId) return;
    const previous = brand.isListed;
    const next = !previous;
    const applyStatsDelta = (listed) =>
      setStats((prev) => ({
        ...prev,
        active: prev.active + (listed ? 1 : -1),
        inactive: prev.inactive + (listed ? -1 : 1),
      }));

    setTogglingId(brand._id);
    setBrands((prev) =>
      prev.map((b) => (b._id === brand._id ? { ...b, isListed: next } : b))
    );
    applyStatsDelta(next);
    try {
      const { data } = await axiosInstance.patch(
        `/admin/brands/${brand._id}/toggle-status`
      );
      toast.success(data.message);
      window.dispatchEvent(new Event('brands-updated'));
    } catch (err) {
      setBrands((prev) =>
        prev.map((b) => (b._id === brand._id ? { ...b, isListed: previous } : b))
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
        inactive: prev.inactive + (!target.isListed ? (blocked ? -1 : 1) : 0),
      }));

    setBlocking(true);
    setBrands((prev) =>
      prev.map((b) => (b._id === target._id ? { ...b, isBlocked: becomingBlocked } : b))
    );
    applyBlockDelta(becomingBlocked);
    try {
      const { data } = await axiosInstance.patch(
        `/admin/brands/${target._id}/toggle-block`
      );
      toast.success(data.message);
      setBlockTarget(null);
      window.dispatchEvent(new Event('brands-updated'));
    } catch (err) {
      setBrands((prev) =>
        prev.map((b) => (b._id === target._id ? { ...b, isBlocked: target.isBlocked } : b))
      );
      applyBlockDelta(target.isBlocked);
      toast.error(err.response?.data?.message || 'Failed to update brand block status');
    } finally {
      setBlocking(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(`/admin/brands/${deleteTarget._id}`);
      toast.success(data.message);
      setDeleteTarget(null);
      window.dispatchEvent(new Event('brands-updated'));
      await reload().catch(() => {});
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete brand');
    } finally {
      setDeleting(false);
    }
  };

  // --- Render ---
  return (
    <div className="categories-page">
      {/* Header */}
      <div className="categories-header-row">
        <div>
          <h1>Brands</h1>
          <p>Manage product brands, logos, storefront availability, and linked items</p>
        </div>
        <Link to="/admin/brands/new" className="btn-add-category">
          <Plus size={15} /> Add Brand
        </Link>
      </div>

      {/* Toolbar */}
      <div className="categories-toolbar">
        <div className="categories-search-group">
          <form onSubmit={handleSearchSubmit} className="categories-search-box">
            <Search className="categories-search-icon" size={16} />
            <input
              type="text"
              placeholder="Search brands by name, slug, country, or keyword..."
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
            id="brand-status-filter"
            className="categories-filter-select"
            value={statusFilter}
            onChange={(nextStatus) => {
              setStatusFilter(nextStatus);
              setPage(1);
            }}
            prefix="Status:"
            align="right"
            ariaLabel="Filter brands by status"
            options={[
              { value: 'all', label: `All Statuses (${stats.total})` },
              { value: 'active', label: `Active (${stats.active})` },
              { value: 'inactive', label: `Inactive (${stats.inactive})` },
              { value: 'blocked', label: `Blocked (${stats.blocked || 0})` },
            ]}
          />

          <MobifysSelect
            id="brand-category-filter"
            className="categories-filter-select"
            value={categoryFilter}
            onChange={(nextCategory) => {
              setCategoryFilter(nextCategory);
              setPage(1);
            }}
            prefix="Category:"
            align="right"
            ariaLabel="Filter brands by category"
            options={[
              { value: 'all', label: 'All Categories' },
              ...categoryOptions.map((cat) => ({
                value: cat._id,
                label: cat.name,
              })),
            ]}
          />

          <MobifysSelect
            id="brand-sort-select"
            className="categories-filter-select"
            value={sortBy}
            onChange={(nextSort) => {
              setSortBy(nextSort);
              setPage(1);
            }}
            prefix="Sort:"
            align="right"
            ariaLabel="Sort brands"
            options={SORT_OPTIONS}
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
                <th>Brand</th>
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
                    <TimelessLoader size="md" label="Loading brands..." />
                  </td>
                </tr>
              ) : brands.length === 0 ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    No brands found.
                  </td>
                </tr>
              ) : (
                brands.map((brand) => (
                  <tr key={brand._id}>
                    <td>
                      <div className="category-name-cell">
                        <div className="category-icon-box">
                          {brand.logo ? (
                            <img src={brand.logo} alt={brand.name} />
                          ) : (
                            <Award size={18} />
                          )}
                        </div>
                        <div>
                          <div className="category-title">
                            {brand.name}
                            {brand.country ? (
                              <span
                                style={{
                                  marginLeft: '8px',
                                  fontSize: '11px',
                                  fontWeight: 500,
                                  color: '#6b7280',
                                }}
                              >
                                ({brand.country})
                              </span>
                            ) : null}
                          </div>
                          <div className="category-desc">
                            {brand.description || 'No description added'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="slug-pill">/{brand.slug}</span>
                    </td>

                    <td>
                      <span className="items-count-pill">
                        {brand.productCount} {brand.productCount === 1 ? 'item' : 'items'}
                      </span>
                    </td>

                    <td>
                      {brand.isBlocked ? (
                        <span className="cat-status-pill blocked">Blocked</span>
                      ) : (
                        <StatusSegmentedToggle
                          isOn={brand.isListed}
                          disabled={togglingId === brand._id}
                          onToggle={() => handleToggleStatus(brand)}
                          ariaLabel={`Listing status for ${brand.name}`}
                        />
                      )}
                    </td>

                    <td>
                      <div className="category-actions">
                        <Link
                          to={`/admin/brands/${brand._id}`}
                          state={{ breadcrumbLabel: brand.name }}
                          title="View Brand"
                          className="cat-action-btn"
                        >
                          <Eye size={16} />
                        </Link>
                        <Link
                          to={`/admin/brands/edit/${brand._id}`}
                          state={{ breadcrumbLabel: brand.name }}
                          title="Edit Brand"
                          className="cat-action-btn edit"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setBlockTarget(brand)}
                          title={brand.isBlocked ? 'Unblock Brand' : 'Block Brand'}
                          aria-label={
                            brand.isBlocked ? `Unblock ${brand.name}` : `Block ${brand.name}`
                          }
                          className={`cat-action-btn ${brand.isBlocked ? 'unblock' : 'block'}`}
                        >
                          {brand.isBlocked ? <CheckCircle size={15} /> : <Ban size={15} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(brand)}
                          title="Delete Brand"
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
              <strong>{pagination.totalBrands}</strong> brands
            </div>
            <span className="footer-limit-dot" aria-hidden="true">•</span>
            <PageLimitInput
              id="brands-page-limit"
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
                ? 'This brand will be available for selection and visible in active brand listings again.'
                : 'This brand will be blocked from active brand listings and new product assignment.'}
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
              This brand will be removed from the admin brand directory (soft delete).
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
