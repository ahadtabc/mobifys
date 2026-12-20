// Admin Coupons Management Page: orchestrates coupon CRUD, filters, and modal workflows

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import CouponsTable from './components/CouponsTable';
import CouponFormModal from './components/CouponFormModal';
import CouponDeleteModal from './components/CouponDeleteModal';
import '@/styles/adminConfirmModal.css';
import '@/styles/adminList.css';
import '@/styles/adminForm.css';
import './CouponsPage.css';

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

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [extraProductMap, setExtraProductMap] = useState({});
  const [totalCatalogProducts, setTotalCatalogProducts] = useState(0);
  const [scopeTab, setScopeTab] = useState('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [productSearch, setProductSearch] = useState('');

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
      .catch(() => {
        if (active) toast.error('Failed to load catalog data');
      });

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
    if (togglingId) return;
    const previous = coupon.isActive;
    const next = !previous;
    setTogglingId(coupon._id);
    // Optimistic update: flip in place, no refetch/loader flash.
    setCoupons((prev) =>
      prev.map((c) => (c._id === coupon._id ? { ...c, isActive: next } : c))
    );
    try {
      const { data } = await axiosInstance.patch(`/admin/coupons/${coupon._id}/toggle-status`);
      toast.success(data.message);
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
      await reloadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon');
    } finally {
      setDeleting(false);
    }
  };

  const totalSelectedScope =
    form.applicableCategories.length + form.applicableProducts.length;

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
        scopeTab={scopeTab}
        setScopeTab={setScopeTab}
        totalSelectedScope={totalSelectedScope}
        filteredCategories={filteredCategories}
        categoryLookup={categoryLookup}
        categorySearch={categorySearch}
        setCategorySearch={setCategorySearch}
        filteredProducts={filteredProducts}
        allKnownProducts={allKnownProducts}
        productSearch={productSearch}
        setProductSearch={setProductSearch}
        toggleScopeId={toggleScopeId}
        onClose={() => setShowModal(false)}
        onSubmit={handleSaveCoupon}
      />

      <CouponDeleteModal
        deleteTarget={deleteTarget}
        deleting={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
