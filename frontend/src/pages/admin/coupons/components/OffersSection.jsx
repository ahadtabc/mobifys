// Offers Section: embedded inside Admin Coupons & Deals page to manage product & category offers

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, CheckCircle2, Percent, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import OffersTable from './OffersTable';
import OfferFormModal from './OfferFormModal';
import OfferDeleteModal from './OfferDeleteModal';

const toLocalDateInput = (date) => {
  const d = new Date(date);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
};

const createEmptyForm = () => {
  const today = new Date();
  const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  return {
    title: '',
    type: 'PRODUCT',
    productId: '',
    categoryId: '',
    discountPercentage: '',
    startDate: toLocalDateInput(today),
    endDate: toLocalDateInput(nextMonth),
    usageLimit: '',
    isActive: true,
  };
};

export default function OffersSection({ showCreateModal, onCloseCreateModal }) {
  const [offers, setOffers] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState(createEmptyForm);
  const [saving, setSaving] = useState(false);

  const fetchOffers = useCallback(async () => {
    const { data } = await axiosInstance.get('/admin/offers', {
      params: { status: statusFilter },
    });
    return data;
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchOffers(),
      axiosInstance.get('/admin/products', { params: { limit: 200 } }),
      axiosInstance.get('/admin/categories', { params: { limit: 200 } }),
    ])
      .then(([offerRes, prodRes, catRes]) => {
        if (!active) return;
        setOffers(offerRes?.offers || []);
        if (offerRes?.stats) setStats(offerRes.stats);
        setProducts(prodRes.data?.products || []);
        setCategories(catRes.data?.categories || []);
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load offers');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchOffers]);

  const reloadOffers = async () => {
    const data = await fetchOffers();
    setOffers(data?.offers || []);
    if (data?.stats) setStats(data.stats);
  };

  const filteredOffers = useMemo(() => {
    const q = appliedSearch.trim().toLowerCase();
    return offers.filter((offer) => {
      if (typeFilter !== 'ALL' && offer.type !== typeFilter) return false;
      if (!q) return true;
      const targetName =
        offer.type === 'PRODUCT'
          ? `${offer.product?.name || ''} ${offer.product?.sku || ''}`
          : offer.category?.name || '';
      return (
        (offer.title || '').toLowerCase().includes(q) ||
        targetName.toLowerCase().includes(q)
      );
    });
  }, [offers, appliedSearch, typeFilter]);

  const handleSaveOffer = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleanTitle = form.title.trim();
    const pct = Number(form.discountPercentage);

    if (cleanTitle.length < 2 || cleanTitle.length > 100) {
      toast.error('Offer title must be between 2 and 100 characters');
      return;
    }
    if (form.type === 'PRODUCT' && !form.productId) {
      toast.error('Please select a product');
      return;
    }
    if (form.type === 'CATEGORY' && !form.categoryId) {
      toast.error('Please select a category');
      return;
    }
    if (!Number.isFinite(pct) || pct < 1 || pct > 90) {
      toast.error('Discount percentage must be between 1 and 90');
      return;
    }
    if (!form.startDate || !form.endDate) {
      toast.error('Start date and end date are required');
      return;
    }

    const start = new Date(`${form.startDate}T00:00:00`);
    const end = new Date(`${form.endDate}T23:59:59`);
    if (end <= start) {
      toast.error('End date must be after start date');
      return;
    }

    const usageLimitVal = form.usageLimit === '' ? 0 : Number(form.usageLimit);
    if (!Number.isInteger(usageLimitVal) || usageLimitVal < 0) {
      toast.error('Usage limit must be 0 or a positive whole number');
      return;
    }

    setSaving(true);
    let created;
    try {
      const { data } = await axiosInstance.post('/admin/offers', {
        title: cleanTitle,
        type: form.type,
        productId: form.type === 'PRODUCT' ? form.productId : null,
        categoryId: form.type === 'CATEGORY' ? form.categoryId : null,
        discountPercentage: pct,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        usageLimit: usageLimitVal,
        isActive: form.isActive,
      });
      created = data;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create offer');
      setSaving(false);
      return;
    }

    toast.success(created?.message || 'Offer created successfully');
    setForm(createEmptyForm());
    onCloseCreateModal?.();
    await reloadOffers().catch(() => {});
    setSaving(false);
  };

  const handleToggle = async (offer) => {
    setTogglingId(offer._id);
    try {
      const { data } = await axiosInstance.patch(`/admin/offers/${offer._id}/toggle`);
      toast.success(data.message || 'Offer status updated');
      await reloadOffers().catch(() => {});
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update offer status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    let deletedRes;
    try {
      const { data } = await axiosInstance.delete(`/admin/offers/${deleteTarget._id}`);
      deletedRes = data;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete offer');
      setDeleting(false);
      return;
    }

    toast.success(deletedRes?.message || 'Offer deleted successfully');
    setDeleteTarget(null);
    await reloadOffers().catch(() => {});
    setDeleting(false);
  };

  return (
    <>
      <div className="promo-stats-grid" role="group" aria-label="Filter offers by status">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`promo-stat-card ${statusFilter === 'all' ? 'is-selected' : ''}`}
        >
          <div className="promo-stat-icon total">
            <Percent size={18} />
          </div>
          <div className="promo-stat-content">
            <span className="promo-stat-label">Total Offers</span>
            <strong className="promo-stat-value">{stats.total.toLocaleString('en-IN')}</strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('active')}
          className={`promo-stat-card ${statusFilter === 'active' ? 'is-selected' : ''}`}
        >
          <div className="promo-stat-icon active">
            <CheckCircle2 size={18} />
          </div>
          <div className="promo-stat-content">
            <span className="promo-stat-label">Active Offers</span>
            <strong className="promo-stat-value">{stats.active.toLocaleString('en-IN')}</strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('inactive')}
          className={`promo-stat-card ${statusFilter === 'inactive' ? 'is-selected' : ''}`}
        >
          <div className="promo-stat-icon inactive">
            <Ban size={18} />
          </div>
          <div className="promo-stat-content">
            <span className="promo-stat-label">Inactive Offers</span>
            <strong className="promo-stat-value">{stats.inactive.toLocaleString('en-IN')}</strong>
          </div>
        </button>
      </div>

      <div className="categories-toolbar">
        <div className="categories-search-group">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSearch(searchInput.trim());
            }}
            className="categories-search-box"
          >
            <Search className="categories-search-icon" size={16} />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search offers by title, product, or category..."
              className="categories-search-input"
            />
            {(searchInput || appliedSearch) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setAppliedSearch('');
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
            onClick={() => setAppliedSearch(searchInput.trim())}
            className="btn-search-submit"
          >
            Search
          </button>
        </div>

        <MobifysSelect
          id="offer-type-filter"
          value={typeFilter}
          onChange={(val) => setTypeFilter(val)}
          align="right"
          options={[
            { value: 'ALL', label: 'All Types' },
            { value: 'PRODUCT', label: 'Product Offers' },
            { value: 'CATEGORY', label: 'Category Offers' },
          ]}
        />
      </div>

      <OffersTable
        offers={filteredOffers}
        loading={loading}
        togglingId={togglingId}
        onToggle={handleToggle}
        onDeleteRequest={setDeleteTarget}
      />

      <OfferFormModal
        isOpen={showCreateModal}
        form={form}
        setForm={setForm}
        products={products}
        categories={categories}
        saving={saving}
        onClear={() => setForm(createEmptyForm())}
        onClose={() => {
          setForm(createEmptyForm());
          onCloseCreateModal();
        }}
        onSubmit={handleSaveOffer}
      />

      <OfferDeleteModal
        deleteTarget={deleteTarget}
        deleting={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
