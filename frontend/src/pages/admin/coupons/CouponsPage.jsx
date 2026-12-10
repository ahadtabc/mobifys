// React Page: Admin Coupons Management (`CouponsPage.jsx`)

import { useCallback, useEffect, useMemo, useState } from 'react';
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
  Layers,
  Package,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import PageLimitInput from '@/components/common/PageLimitInput';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';
import '@/styles/adminForm.css';
import './CouponsPage.css';

// --- Default Form & Scope Helpers ---
const EMPTY_FORM = {
  code: '',
  title: '',
  description: '',
  discountType: 'percentage',
  discountValue: '10',
  minOrderAmount: '0',
  maxDiscountAmount: '0',
  applicableCategories: [],
  applicableProducts: [],
  expiresAt: '',
  isActive: true,
};

const extractScopeIds = (list = []) =>
  Array.isArray(list)
    ? list
        .map((item) => (typeof item === 'object' && item !== null ? item._id : item))
        .filter(Boolean)
        .map(String)
    : [];

function ScopeMultiPicker({
  items,
  selectedIds,
  lookupMap,
  onToggle,
  onRemove,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  emptyMessage,
  renderMeta,
  showThumb = false,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {selectedIds.length > 0 && (
        <div className="coupon-selected-chips">
          {selectedIds.map((id) => {
            const item = lookupMap.get(id);
            const label = item?.name || id;
            return (
              <span key={id} className="coupon-chip">
                <span className="coupon-chip-label" title={label}>
                  {label}
                </span>
                <button
                  type="button"
                  className="coupon-chip-remove"
                  onClick={() => onRemove(id)}
                  aria-label={`Remove ${label}`}
                >
                  <X size={11} />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="coupon-picker-search">
        <Search className="coupon-picker-search-icon" size={14} />
        <input
          type="text"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
        />
        {searchValue && (
          <button
            type="button"
            className="coupon-picker-clear"
            onClick={() => onSearchChange('')}
            aria-label="Clear filter"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* Scrollable list of selectable items */}
      <div className="coupon-picker-list">
        {items.length === 0 ? (
          <div className="coupon-picker-empty">{emptyMessage}</div>
        ) : (
          items.map((item) => {
            const id = String(item._id);
            const isSelected = selectedIds.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggle(id)}
                className={`coupon-picker-row ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="coupon-picker-row-main">
                  <span className="coupon-picker-check" aria-hidden="true">
                    {isSelected && <Check size={12} />}
                  </span>
                  {showThumb && item.images?.[0] && (
                    <img
                      src={item.images[0]}
                      alt={item.name}
                      className="coupon-picker-thumb"
                    />
                  )}
                  <div className="coupon-picker-copy">
                    <span className="coupon-picker-name">{item.name}</span>
                    {item.sku && (
                      <span className="coupon-picker-sub">
                        {item.sku}
                        {item.category?.name ? ` • ${item.category.name}` : ''}
                      </span>
                    )}
                  </div>
                </div>
                <span className="coupon-picker-meta">{renderMeta(item)}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function AdminCoupons() {
  // --- Component State & Hooks ---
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

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [extraProductMap, setExtraProductMap] = useState({});
  const [totalCatalogProducts, setTotalCatalogProducts] = useState(0);
  const [scopeTab, setScopeTab] = useState('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [productSearch, setProductSearch] = useState('');

  // --- Load Data on Mount (useEffect) & Derived Lookups ---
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

  useEffect(() => {
    let active = true;
    Promise.all([
      axiosInstance.get('/admin/categories', { params: { page: 1, limit: 100 } }),
      axiosInstance.get('/admin/products', { params: { page: 1, limit: 100 } }),
    ])
      .then(([catRes, prodRes]) => {
        if (!active) return;
        setCategories(catRes.data?.categories || []);
        const loadedProducts = prodRes.data?.products || [];
        setProducts(loadedProducts);
        setTotalCatalogProducts(
          prodRes.data?.pagination?.totalProducts ?? loadedProducts.length
        );
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cleanQuery = productSearch.trim();
    if (!showModal || !cleanQuery || totalCatalogProducts <= products.length) {
      return undefined;
    }

    let active = true;
    const timer = setTimeout(() => {
      axiosInstance
        .get('/admin/products', { params: { search: cleanQuery, page: 1, limit: 50 } })
        .then(({ data }) => {
          if (!active) return;
          const fetched = data?.products || [];
          if (fetched.length > 0) {
            setExtraProductMap((prev) => {
              const next = { ...prev };
              fetched.forEach((p) => {
                next[String(p._id)] = p;
              });
              return next;
            });
          }
        })
        .catch(() => {});
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [showModal, productSearch, totalCatalogProducts, products.length]);

  const categoryLookup = useMemo(() => {
    const map = new Map();
    categories.forEach((cat) => map.set(String(cat._id), cat));
    return map;
  }, [categories]);

  const allKnownProducts = useMemo(() => {
    const map = new Map();
    products.forEach((prod) => map.set(String(prod._id), prod));
    Object.values(extraProductMap).forEach((prod) => {
      if (prod?._id) map.set(String(prod._id), prod);
    });
    return map;
  }, [products, extraProductMap]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => c.name?.toLowerCase().includes(q));
  }, [categories, categorySearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = Array.from(allKnownProducts.values());
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.category?.name?.toLowerCase().includes(q)
    );
  }, [allKnownProducts, productSearch]);

  // --- Event Handlers (Clicks / Submits) ---
  const reloadCoupons = async () => {
    const data = await fetchCoupons();
    setCoupons(data.coupons || []);
    setPagination(data.pagination);
  };

  const openCreateModal = () => {
    setEditingCoupon(null);
    setForm(EMPTY_FORM);
    setScopeTab('all');
    setCategorySearch('');
    setProductSearch('');
    setShowModal(true);
  };

  const openEditModal = (coupon) => {
    setEditingCoupon(coupon);
    if (Array.isArray(coupon.applicableProducts) && coupon.applicableProducts.length > 0) {
      setExtraProductMap((prev) => {
        const next = { ...prev };
        coupon.applicableProducts.forEach((prod) => {
          if (prod && typeof prod === 'object' && prod._id) {
            next[String(prod._id)] = prod;
          }
        });
        return next;
      });
    }

    setForm({
      code: coupon.code || '',
      title: coupon.title || '',
      description: coupon.description || '',
      discountType: coupon.discountType || 'percentage',
      discountValue: String(coupon.discountValue ?? ''),
      minOrderAmount: String(coupon.minOrderAmount ?? 0),
      maxDiscountAmount: String(coupon.maxDiscountAmount ?? 0),
      applicableCategories: extractScopeIds(coupon.applicableCategories),
      applicableProducts: extractScopeIds(coupon.applicableProducts),
      expiresAt: coupon.expiresAt ? new Date(coupon.expiresAt).toISOString().slice(0, 10) : '',
      isActive: Boolean(coupon.isActive),
    });
    setScopeTab(
      coupon.applicableProducts?.length && !coupon.applicableCategories?.length
        ? 'products'
        : coupon.applicableCategories?.length || coupon.applicableProducts?.length
          ? 'categories'
          : 'all'
    );
    setCategorySearch('');
    setProductSearch('');
    setShowModal(true);
  };

  const toggleScopeId = (field, id) => {
    setForm((prev) => {
      const current = prev[field] || [];
      const exists = current.includes(id);
      return {
        ...prev,
        [field]: exists ? current.filter((item) => item !== id) : [...current, id],
      };
    });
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
        applicableCategories: form.applicableCategories,
        applicableProducts: form.applicableProducts,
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

  const totalSelectedScope =
    form.applicableCategories.length + form.applicableProducts.length;

  // --- UI Render (JSX) ---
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

      {/* Search toolbar */}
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

      {/* Coupons table & pagination footer */}
      <div className="categories-table-card">
        <div className="categories-table-scroll">
          <table className="categories-table">
            <thead>
              <tr>
                <th>Code &amp; Offer</th>
                <th>Discount</th>
                <th>Applies To</th>
                <th>Min Order</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty-cell">
                    No coupons created yet.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => {
                  const catList = Array.isArray(c.applicableCategories)
                    ? c.applicableCategories
                    : [];
                  const prodList = Array.isArray(c.applicableProducts)
                    ? c.applicableProducts
                    : [];
                  const isSitewide = catList.length === 0 && prodList.length === 0;

                  return (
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
                        <div className="coupon-scope-badges">
                          {isSitewide ? (
                            <span className="coupon-scope-pill">All Products</span>
                          ) : (
                            <>
                              {catList.length > 0 && (
                                <span
                                  className="coupon-scope-pill is-category"
                                  title={catList.map((cat) => cat?.name || cat).join(', ')}
                                >
                                  <Layers size={11} />
                                  {catList.length === 1
                                    ? catList[0]?.name || '1 Category'
                                    : `${catList.length} Categories`}
                                </span>
                              )}
                              {prodList.length > 0 && (
                                <span
                                  className="coupon-scope-pill is-product"
                                  title={prodList.map((prod) => prod?.name || prod).join(', ')}
                                >
                                  <Package size={11} />
                                  {prodList.length === 1
                                    ? prodList[0]?.name || '1 Product'
                                    : `${prodList.length} Products`}
                                </span>
                              )}
                            </>
                          )}
                        </div>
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
                  );
                })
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
            className="block-modal-card coupon-modal-card"
            role="dialog"
            aria-modal="true"
          >
            <div className="coupon-modal-header">
              <div className="coupon-modal-title-wrap">
                <div className="coupon-modal-icon">
                  <Ticket size={18} />
                </div>
                <div>
                  <h2>{editingCoupon ? `Edit ${editingCoupon.code}` : 'Create Promo Coupon'}</h2>
                  <p className="coupon-modal-subtitle">
                    Configure discount rules and target categories or specific products
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="coupon-modal-close"
                onClick={() => setShowModal(false)}
                disabled={saving}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="coupon-form-grid">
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

              <div className="cat-two-col">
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
                <div className="cat-field">
                  <label htmlFor="coupon-desc">Description (Optional)</label>
                  <input
                    id="coupon-desc"
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Valid on select items"
                    className="cat-input"
                  />
                </div>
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

              <div className="coupon-scope-box">
                <div className="coupon-scope-top">
                  <div>
                    <div className="coupon-scope-title">
                      Coupon Eligibility (Categories &amp; Products)
                    </div>
                    <div className="coupon-scope-sub">
                      {totalSelectedScope === 0
                        ? 'Applies storewide to all products.'
                        : `Restricted to ${form.applicableCategories.length} category(ies) and ${form.applicableProducts.length} product(s).`}
                    </div>
                  </div>
                </div>

                <div className="coupon-scope-segmented" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={scopeTab === 'all'}
                    onClick={() => {
                      setScopeTab('all');
                      setForm((prev) => ({
                        ...prev,
                        applicableCategories: [],
                        applicableProducts: [],
                      }));
                    }}
                    className={`coupon-scope-seg-btn ${scopeTab === 'all' ? 'active' : ''}`}
                  >
                    All Products
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={scopeTab === 'categories'}
                    onClick={() => setScopeTab('categories')}
                    className={`coupon-scope-seg-btn ${scopeTab === 'categories' ? 'active' : ''}`}
                  >
                    <Layers size={13} />
                    Categories
                    <span className="coupon-scope-seg-count">
                      {form.applicableCategories.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={scopeTab === 'products'}
                    onClick={() => setScopeTab('products')}
                    className={`coupon-scope-seg-btn ${scopeTab === 'products' ? 'active' : ''}`}
                  >
                    <Package size={13} />
                    Products
                    <span className="coupon-scope-seg-count">
                      {form.applicableProducts.length}
                    </span>
                  </button>
                </div>

                {scopeTab === 'all' ? (
                  <div className="coupon-scope-all-banner">
                    <span>
                      This coupon applies to <strong>all products</strong> across every category.
                    </span>
                  </div>
                ) : scopeTab === 'categories' ? (
                  <ScopeMultiPicker
                    items={filteredCategories}
                    selectedIds={form.applicableCategories}
                    lookupMap={categoryLookup}
                    onToggle={(id) => toggleScopeId('applicableCategories', id)}
                    onRemove={(id) => toggleScopeId('applicableCategories', id)}
                    searchValue={categorySearch}
                    onSearchChange={setCategorySearch}
                    searchPlaceholder="Filter categories by name..."
                    emptyMessage="No categories found."
                    renderMeta={(cat) =>
                      `${cat.productCount ?? 0} ${cat.productCount === 1 ? 'product' : 'products'}`
                    }
                  />
                ) : (
                  <ScopeMultiPicker
                    items={filteredProducts}
                    selectedIds={form.applicableProducts}
                    lookupMap={allKnownProducts}
                    onToggle={(id) => toggleScopeId('applicableProducts', id)}
                    onRemove={(id) => toggleScopeId('applicableProducts', id)}
                    searchValue={productSearch}
                    onSearchChange={setProductSearch}
                    searchPlaceholder="Search products by name, SKU, or category..."
                    emptyMessage="No matching products found."
                    showThumb
                    renderMeta={(prod) =>
                      `₹${Number(prod.salePrice || 0).toLocaleString('en-IN')}`
                    }
                  />
                )}
              </div>
            </div>

            <div className="block-modal-actions coupon-modal-footer">
              <button
                type="button"
                className="block-modal-cancel"
                onClick={() => setShowModal(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="btn-add-category" style={{ border: 'none' }} disabled={saving}>
                <Check size={14} /> {saving ? 'Saving...' : 'Save Coupon'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete confirmation modal */}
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
