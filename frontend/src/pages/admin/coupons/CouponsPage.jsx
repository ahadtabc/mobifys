import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  X,
  Plus,
  Pencil,
  Trash2,
  Ticket,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import PageLimitInput from '@/components/common/PageLimitInput';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';
import '@/styles/adminForm.css';

const EMPTY_FORM = {
  code: '',
  title: '',
  description: '',
  discountType: 'percentage',
  discountValue: '10',
  minOrderAmount: '0',
  maxDiscountAmount: '0',
  expiresAt: '',
  isActive: true,
};

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalCoupons: 0,
    showingFrom: 0,
    showingTo: 0,
  });
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [editingCoupon, setEditingCoupon] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchCoupons = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/coupons', {
      params: { search: appliedSearch, page, limit },
    });
    return data;
  }, [appliedSearch, page, limit]);

  useEffect(() => {
    let active = true;
    fetchCoupons()
      .then((data) => {
        if (!active) return;
        setCoupons(data.coupons || []);
        setPagination(data.pagination);
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load coupons');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchCoupons]);

  const reloadCoupons = async () => {
    const data = await fetchCoupons();
    setCoupons(data.coupons || []);
    setPagination(data.pagination);
  };

  const openCreateModal = () => {
    setEditingCoupon(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (coupon) => {
    setEditingCoupon(coupon);
    setForm({
      code: coupon.code || '',
      title: coupon.title || '',
      description: coupon.description || '',
      discountType: coupon.discountType || 'percentage',
      discountValue: String(coupon.discountValue ?? ''),
      minOrderAmount: String(coupon.minOrderAmount ?? 0),
      maxDiscountAmount: String(coupon.maxDiscountAmount ?? 0),
      expiresAt: coupon.expiresAt ? new Date(coupon.expiresAt).toISOString().slice(0, 10) : '',
      isActive: Boolean(coupon.isActive),
    });
    setShowModal(true);
  };

  const handleSaveCoupon = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase(),
        title: form.title.trim(),
        description: form.description.trim(),
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount || 0),
        maxDiscountAmount: Number(form.maxDiscountAmount || 0),
        expiresAt: form.expiresAt || null,
      };
      if (editingCoupon) {
        const { data } = await axiosInstance.put(`/admin/coupons/${editingCoupon._id}`, payload);
        toast.success(data.message);
      } else {
        const { data } = await axiosInstance.post('/admin/coupons', payload);
        toast.success(data.message);
      }
      setShowModal(false);
      await reloadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save coupon');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon) => {
    try {
      setTogglingId(coupon._id);
      const { data } = await axiosInstance.patch(`/admin/coupons/${coupon._id}/toggle-status`);
      toast.success(data.message);
      await reloadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const { data } = await axiosInstance.delete(`/admin/coupons/${deleteTarget._id}`);
      toast.success(data.message);
      setDeleteTarget(null);
      await reloadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="categories-page">
      <div className="categories-header-row">
        <div>
          <h1>Coupons &amp; Deals</h1>
          <p>Manage promotional coupon codes displayed on product pages and applied in cart</p>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-add-category">
          <Plus size={15} /> Create Coupon
        </button>
      </div>

      <div className="categories-toolbar">
        <div className="categories-search-group">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedSearch(searchInput.trim());
            }}
            className="categories-search-box"
          >
            <Search className="categories-search-icon" size={16} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search coupons by code or title..."
              className="categories-search-input"
            />
            {(searchInput || appliedSearch) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setAppliedSearch('');
                  setPage(1);
                }}
                title="Clear search"
                className="categories-clear-btn"
              >
                <X size={14} />
              </button>
            )}
          </form>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setAppliedSearch(searchInput.trim());
            }}
            className="btn-search-submit"
          >
            Search
          </button>
        </div>
      </div>

      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Code &amp; Offer</th>
                <th>Discount</th>
                <th>Min Order</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={5} className="table-empty-cell">
                    No coupons created yet.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div className="category-name-cell">
                        <div className="category-icon-box">
                          <Ticket size={18} color="#ff5722" />
                        </div>
                        <div>
                          <div className="category-title">{c.code}</div>
                          <div className="category-desc">{c.title}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="items-count-pill">
                        {c.discountType === 'flat'
                          ? `₹${Number(c.discountValue).toLocaleString('en-IN')} OFF`
                          : `${c.discountValue}% OFF`}
                      </span>
                    </td>
                    <td>
                      {c.minOrderAmount > 0
                        ? `₹${Number(c.minOrderAmount).toLocaleString('en-IN')}`
                        : 'No minimum'}
                    </td>
                    <td>
                      <div className="status-switch-wrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={c.isActive}
                          disabled={togglingId === c._id}
                          onClick={() => handleToggle(c)}
                          className={`switch-toggle ${c.isActive ? 'is-on' : ''}`}
                        >
                          <span className="switch-knob" />
                        </button>
                        <span className={`status-label-text ${c.isActive ? 'active' : 'inactive'}`}>
                          • {c.isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="category-actions">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="cat-action-btn"
                          title="Edit Coupon"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          className="cat-action-btn delete"
                          title="Delete Coupon"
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
              <strong>{pagination.totalCoupons}</strong> coupons
            </div>
            <span className="footer-limit-dot" aria-hidden="true">•</span>
            <PageLimitInput
              id="coupons-page-limit"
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
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {showModal && (
        <div
          className="block-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setShowModal(false);
          }}
        >
          <form
            onSubmit={handleSaveCoupon}
            className="block-modal-card"
            style={{ maxWidth: '480px', textAlign: 'left' }}
            role="dialog"
            aria-modal="true"
          >
            <h2 style={{ marginBottom: '12px' }}>
              {editingCoupon ? `Edit ${editingCoupon.code}` : 'Create Promo Coupon'}
            </h2>

            <div style={{ display: 'grid', gap: '12px' }}>
              <div className="cat-two-col">
                <div className="cat-field">
                  <label htmlFor="coupon-code">Coupon Code *</label>
                  <input
                    id="coupon-code"
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="MOBI10"
                    className="cat-input"
                  />
                </div>
                <div className="cat-field">
                  <label htmlFor="coupon-type">Discount Type</label>
                  <MobifysSelect
                    id="coupon-type"
                    variant="field"
                    value={form.discountType}
                    onChange={(val) => setForm({ ...form, discountType: val })}
                    options={[
                      { value: 'percentage', label: 'Percentage (%)' },
                      { value: 'flat', label: 'Flat Amount (₹)' },
                    ]}
                  />
                </div>
              </div>

              <div className="cat-field">
                <label htmlFor="coupon-title">Offer Title *</label>
                <input
                  id="coupon-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Save 10% on robotics hardware"
                  className="cat-input"
                />
              </div>

              <div className="cat-two-col">
                <div className="cat-field">
                  <label htmlFor="coupon-val">
                    {form.discountType === 'flat' ? 'Discount (₹) *' : 'Discount (%) *'}
                  </label>
                  <input
                    id="coupon-val"
                    type="number"
                    min="1"
                    max={form.discountType === 'percentage' ? 90 : undefined}
                    required
                    value={form.discountValue}
                    onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                    className="cat-input"
                  />
                </div>
                <div className="cat-field">
                  <label htmlFor="coupon-min">Min Order Amount (₹)</label>
                  <input
                    id="coupon-min"
                    type="number"
                    min="0"
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                    className="cat-input"
                  />
                </div>
              </div>

              <div className="cat-two-col">
                <div className="cat-field">
                  <label htmlFor="coupon-max">Max Discount Cap (₹)</label>
                  <input
                    id="coupon-max"
                    type="number"
                    min="0"
                    value={form.maxDiscountAmount}
                    onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })}
                    className="cat-input"
                  />
                </div>
                <div className="cat-field">
                  <label htmlFor="coupon-exp">Expiry Date (Optional)</label>
                  <input
                    id="coupon-exp"
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    className="cat-input"
                  />
                </div>
              </div>
            </div>

            <div className="block-modal-actions" style={{ marginTop: '18px' }}>
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setShowModal(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="btn-add-category" disabled={saving}>
                <Check size={14} /> {saving ? 'Saving...' : 'Save Coupon'}
              </button>
            </div>
          </form>
        </div>
      )}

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
            <h2>Delete {deleteTarget.code}?</h2>
            <p>This coupon will be deactivated and removed (soft delete).</p>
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
                onClick={handleDelete}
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
