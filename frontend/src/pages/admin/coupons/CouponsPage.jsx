// Admin Coupons & Deals Page: modal-based coupon creation/editing + table management

import { useCallback, useEffect, useState } from 'react';
import { Ban, CheckCircle2, Percent, Plus, Search, Ticket, X } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import CouponsTable from './components/CouponsTable';
import CouponFormModal from './components/CouponFormModal';
import CouponDeleteModal from './components/CouponDeleteModal';
import OffersSection from './components/OffersSection';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';
import '@/styles/adminForm.css';
import '@/styles/pages/admin/coupons/CouponsPage.css';

const EMPTY_FORM = {
  title: '',
  code: '',
  expiresAt: '',
  usageLimit: '',
  minOrderAmount: '',
  discountType: 'percentage',
  discountValue: '',
  maxDiscountAmount: '',
};

export default function AdminCoupons() {
  const [activeTab, setActiveTab] = useState('coupons');
  const [showOfferModal, setShowOfferModal] = useState(false);

  const [coupons, setCoupons] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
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
      params: { search: appliedSearch, page, limit, status: statusFilter },
    });
    return data;
  }, [appliedSearch, page, limit, statusFilter]);

  useEffect(() => {
    let active = true;
    fetchCoupons()
      .then((data) => {
        if (!active) return;
        setCoupons(data.coupons || []);
        setPagination(data.pagination);
        if (data.stats) setStats(data.stats);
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
    if (data.stats) setStats(data.stats);
  };

  const openCreateModal = () => {
    setEditingCoupon(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (coupon) => {
    setEditingCoupon(coupon);
    setForm({
      title: coupon.title || '',
      code: coupon.code || '',
      expiresAt: coupon.expiresAt ? new Date(coupon.expiresAt).toISOString().slice(0, 10) : '',
      usageLimit: coupon.usageLimit > 0 ? String(coupon.usageLimit) : '',
      minOrderAmount: coupon.minOrderAmount > 0 ? String(coupon.minOrderAmount) : '',
      discountType: coupon.discountType || 'percentage',
      discountValue: coupon.discountValue != null ? String(coupon.discountValue) : '',
      maxDiscountAmount: coupon.maxDiscountAmount > 0 ? String(coupon.maxDiscountAmount) : '',
    });
    setShowModal(true);
  };

  const handleSaveCoupon = async (e) => {
    e.preventDefault();

    const cleanTitle = form.title.trim();
    const cleanCode = form.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const discountVal = Number(form.discountValue);
    const usageLimitVal = form.usageLimit === '' ? 0 : Number(form.usageLimit);
    const minOrderVal = form.minOrderAmount === '' ? 0 : Number(form.minOrderAmount);
    const maxDiscountVal =
      form.discountType === 'flat' || form.maxDiscountAmount === ''
        ? 0
        : Number(form.maxDiscountAmount);

    if (cleanTitle.length < 2 || cleanTitle.length > 80) {
      toast.error('Coupon name must be between 2 and 80 characters');
      return;
    }
    if (cleanCode.length < 3 || cleanCode.length > 24) {
      toast.error('Coupon code must be 3â€“24 alphanumeric characters');
      return;
    }
    if (!Number.isFinite(discountVal) || discountVal <= 0) {
      toast.error('Discount value must be greater than 0');
      return;
    }
    if (form.discountType === 'percentage' && discountVal > 90) {
      toast.error('Percentage discount cannot exceed 90%');
      return;
    }
    if (!Number.isFinite(usageLimitVal) || usageLimitVal < 0) {
      toast.error('Usage count cannot be negative');
      return;
    }
    if (!Number.isFinite(minOrderVal) || minOrderVal < 0) {
      toast.error('Min cart value cannot be negative');
      return;
    }
    if (!Number.isFinite(maxDiscountVal) || maxDiscountVal < 0) {
      toast.error('Maximum discount amount cannot be negative');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        title: cleanTitle,
        code: cleanCode,
        expiresAt: form.expiresAt || null,
        usageLimit: Math.floor(usageLimitVal),
        minOrderAmount: minOrderVal,
        discountType: form.discountType,
        discountValue: discountVal,
        maxDiscountAmount: maxDiscountVal,
        isActive: editingCoupon ? editingCoupon.isActive : true,
      };

      if (editingCoupon) {
        const { data } = await axiosInstance.put(`/admin/coupons/${editingCoupon._id}`, payload);
        toast.success(data.message);
      } else {
        const { data } = await axiosInstance.post('/admin/coupons', payload);
        toast.success(data.message);
      }

      setShowModal(false);
      setEditingCoupon(null);
      setForm(EMPTY_FORM);
      await reloadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save coupon');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon) => {
    if (togglingId) return;
    const previous = coupon.isActive;
    const next = !previous;
    setTogglingId(coupon._id);
    setCoupons((prev) =>
      prev.map((c) => (c._id === coupon._id ? { ...c, isActive: next } : c))
    );
    try {
      const { data } = await axiosInstance.patch(`/admin/coupons/${coupon._id}/toggle-status`);
      toast.success(data.message);
      await reloadCoupons().catch(() => {});
    } catch (err) {
      setCoupons((prev) =>
        prev.map((c) => (c._id === coupon._id ? { ...c, isActive: previous } : c))
      );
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
      await reloadCoupons().catch(() => {});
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
          <h1>Coupons &amp; Offers</h1>
          <p>
            {activeTab === 'coupons'
              ? 'Manage promotional coupon codes displayed on product pages and applied in cart'
              : 'Create product-specific and category-wide percentage offers'}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            activeTab === 'coupons' ? openCreateModal() : setShowOfferModal(true)
          }
          className="btn-add-category coupons-create-btn"
        >
          <Plus size={16} /> {activeTab === 'coupons' ? 'Create Coupon' : 'Create Offer'}
        </button>
      </div>

      <div className="coupons-tabs" role="tablist" aria-label="Coupons and Offers sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'coupons'}
          onClick={() => setActiveTab('coupons')}
          className={`coupons-tab-btn ${activeTab === 'coupons' ? 'active' : ''}`}
        >
          <Ticket size={15} />
          Coupons
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'offers'}
          onClick={() => setActiveTab('offers')}
          className={`coupons-tab-btn ${activeTab === 'offers' ? 'active' : ''}`}
        >
          <Percent size={15} />
          Offers
        </button>
      </div>

      {activeTab === 'offers' ? (
        <OffersSection
          showCreateModal={showOfferModal}
          onCloseCreateModal={() => setShowOfferModal(false)}
        />
      ) : (
        <>
          <div className="promo-stats-grid" role="group" aria-label="Filter coupons by status">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setPage(1);
              }}
              className={`promo-stat-card ${statusFilter === 'all' ? 'is-selected' : ''}`}
            >
              <div className="promo-stat-icon total">
                <Ticket size={18} />
              </div>
              <div className="promo-stat-content">
                <span className="promo-stat-label">Total Coupons</span>
                <strong className="promo-stat-value">{stats.total.toLocaleString('en-IN')}</strong>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('active');
                setPage(1);
              }}
              className={`promo-stat-card ${statusFilter === 'active' ? 'is-selected' : ''}`}
            >
              <div className="promo-stat-icon active">
                <CheckCircle2 size={18} />
              </div>
              <div className="promo-stat-content">
                <span className="promo-stat-label">Active Coupons</span>
                <strong className="promo-stat-value">{stats.active.toLocaleString('en-IN')}</strong>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('inactive');
                setPage(1);
              }}
              className={`promo-stat-card ${statusFilter === 'inactive' ? 'is-selected' : ''}`}
            >
              <div className="promo-stat-icon inactive">
                <Ban size={18} />
              </div>
              <div className="promo-stat-content">
                <span className="promo-stat-label">Inactive Coupons</span>
                <strong className="promo-stat-value">{stats.inactive.toLocaleString('en-IN')}</strong>
              </div>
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
                  placeholder="Search coupons by code or name..."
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

          <CouponsTable
            coupons={coupons}
            loading={loading}
            togglingId={togglingId}
            page={page}
            setPage={setPage}
            limit={limit}
            setLimit={setLimit}
            pagination={pagination}
            onToggle={handleToggle}
            onEdit={openEditModal}
            onDeleteRequest={setDeleteTarget}
          />

          <CouponFormModal
            isOpen={showModal}
            editingCoupon={editingCoupon}
            form={form}
            setForm={setForm}
            saving={saving}
            onClear={() => setForm(EMPTY_FORM)}
            onClose={() => setShowModal(false)}
            onSubmit={handleSaveCoupon}
          />

          <CouponDeleteModal
            deleteTarget={deleteTarget}
            deleting={deleting}
            onClose={() => setDeleteTarget(null)}
            onConfirm={handleDelete}
          />
        </>
      )}
    </div>
  );
}
