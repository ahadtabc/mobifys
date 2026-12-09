import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  Layers,
  Package,
  Pencil,
  Plus,
  Power,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import DealOfTheDayBanner from '@/components/user/home/DealOfTheDayBanner';
import OrbitLoader from '@/components/common/OrbitLoader';
import { resolveColorHex } from '@/utils/colorSwatches';
import './DealOfTheDayModal.css';

const getColorGroupImage = (product, color) => {
  if (!product || !color) return '';
  const match = (product.colorImages || []).find(
    (g) => String(g?.color || '').trim().toLowerCase() === String(color).trim().toLowerCase()
  );
  return match?.images?.[0] || '';
};

const getDefaultVariantForProduct = (product) => {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  if (variants.length === 0) return null;
  return (
    variants.find((v) => v.isFeatured && (v.stock ?? product.stock ?? 0) > 0) ||
    variants.find((v) => v.isActive !== false) ||
    variants[0]
  );
};

const buildVariantFieldsForProduct = (product, variant = null) => {
  const targetVariant = variant === undefined ? getDefaultVariantForProduct(product) : variant;

  // Base product (no variant): treat as normal single product with no variant/color metadata
  if (!targetVariant) {
    const regular = Number(product?.regularPrice || 0);
    const sale = Number(product?.salePrice || regular || 0);
    const discount =
      regular > sale && regular > 0 ? Math.round(((regular - sale) / regular) * 100) : 0;

    return {
      variantId: '',
      variantColor: '',
      variantTier: '',
      variantHex: '',
      image: product?.images?.[0] || '',
      regularPrice: regular,
      dealPrice: sale ? String(sale) : '',
      discountPercentage: String(discount),
    };
  }

  const color = String(targetVariant.color || '').trim();
  const tier = String(targetVariant.tier || '').trim();
  const hex =
    targetVariant.hex ||
    product?.colorImages?.find(
      (g) => String(g?.color || '').trim().toLowerCase() === color.toLowerCase()
    )?.hex ||
    (color ? resolveColorHex(color) : '');
  const regular = Number(targetVariant.regularPrice || product?.regularPrice || 0);
  const sale = Number(targetVariant.salePrice || product?.salePrice || regular || 0);
  const discount =
    regular > sale && regular > 0 ? Math.round(((regular - sale) / regular) * 100) : 0;
  const image =
    getColorGroupImage(product, color) ||
    product?.images?.[0] ||
    '';

  return {
    variantId: targetVariant._id || '',
    variantColor: color,
    variantTier: tier,
    variantHex: hex,
    image,
    regularPrice: regular,
    dealPrice: sale ? String(sale) : '',
    discountPercentage: String(discount),
  };
};

const getAvailableColors = (product) => {
  if (!product) return [];
  const map = new Map();
  (product.variants || []).forEach((v) => {
    const color = String(v?.color || '').trim();
    if (!color) return;
    const key = color.toLowerCase();
    if (!map.has(key)) {
      const groupHex = product.colorImages?.find(
        (g) => String(g?.color || '').trim().toLowerCase() === key
      )?.hex;
      map.set(key, { color, hex: v?.hex || groupHex || resolveColorHex(color) });
    }
  });
  return Array.from(map.values());
};

const getAvailableImages = (product, selectedColor, hasVariant) => {
  if (!product) return [];
  const urls = [];
  const pushUnique = (url) => {
    if (url && !urls.includes(url)) urls.push(url);
  };

  if (hasVariant && selectedColor) {
    const match = (product.colorImages || []).find(
      (g) => String(g?.color || '').trim().toLowerCase() === selectedColor.toLowerCase()
    );
    (match?.images || []).forEach(pushUnique);
    if (urls.length > 0) return urls;
  }

  (product.images || []).forEach(pushUnique);
  return urls;
};

const toLocalInputValue = (dateInput) => {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

const createDefaultForm = (productsList = []) => {
  const firstProduct = productsList[0] || null;
  const now = new Date();
  const ends = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const variantFields = buildVariantFieldsForProduct(firstProduct);

  return {
    product: firstProduct?._id || '',
    variantId: variantFields.variantId,
    variantColor: variantFields.variantColor,
    variantTier: variantFields.variantTier,
    variantHex: variantFields.variantHex,
    image: variantFields.image,
    badgeText: 'Deal of the Day',
    headline: '',
    description: '',
    dealPrice: variantFields.dealPrice,
    discountPercentage: variantFields.discountPercentage,
    ctaText: 'Grab Deal Now',
    startsAt: toLocalInputValue(now),
    endsAt: toLocalInputValue(ends),
    sortOrder: '0',
    isActive: true,
  };
};

const getDealStatus = (deal, nowMs) => {
  if (!deal.isActive) return { label: 'Paused', cls: 'paused' };
  const ends = new Date(deal.endsAt).getTime();
  const starts = deal.startsAt ? new Date(deal.startsAt).getTime() : 0;
  if (ends <= nowMs) return { label: 'Expired', cls: 'expired' };
  if (starts > nowMs) return { label: 'Scheduled', cls: 'paused' };
  return { label: 'Live', cls: 'live' };
};

const computeEndsAtFromPreset = (startsAt, hours) => {
  const base = startsAt ? new Date(startsAt) : new Date();
  const startMs = Number.isNaN(base.getTime()) ? new Date().getTime() : base.getTime();
  return toLocalInputValue(new Date(startMs + hours * 60 * 60 * 1000));
};

export default function DealOfTheDayModal({ isOpen, onClose }) {
  const [deals, setDeals] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingDealId, setEditingDealId] = useState(null);
  const [activePresetHours, setActivePresetHours] = useState(24);
  const [previewMode, setPreviewMode] = useState('form');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [form, setForm] = useState(() => createDefaultForm([]));

  const fetchModalData = useCallback(async () => {
    const [dealsRes, productsRes, categoriesRes] = await Promise.all([
      axiosInstance.get('/admin/deals'),
      axiosInstance.get('/admin/products', { params: { limit: 100, page: 1 } }),
      axiosInstance.get('/admin/categories', { params: { limit: 100 } }),
    ]);
    return {
      loadedDeals: dealsRes.data?.deals || [],
      loadedProducts: productsRes.data?.products || [],
      loadedCategories: categoriesRes.data?.categories || [],
    };
  }, []);

  const applyModalData = useCallback(({ loadedDeals, loadedProducts, loadedCategories }) => {
    setDeals(loadedDeals);
    setProducts(loadedProducts);
    setCategories(loadedCategories);
    setNowMs(Date.now());
    setForm((prev) => (prev.product ? prev : createDefaultForm(loadedProducts)));
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;

    fetchModalData()
      .then((res) => {
        if (active) applyModalData(res);
      })
      .catch((err) => {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load Deal of the Day settings');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const tickId = setInterval(() => setNowMs(Date.now()), 5000);
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      clearInterval(tickId);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, fetchModalData, applyModalData, onClose]);

  const selectedProduct = useMemo(
    () => products.find((p) => p._id === form.product) || null,
    [products, form.product]
  );

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      const catId = String(p.category?._id || p.category || '');
      if (productCategoryFilter !== 'all' && catId !== productCategoryFilter) {
        return false;
      }
      if (!query) return true;
      const haystack = [p.name, p.brand, p.sku, p.category?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [products, productSearch, productCategoryFilter]);

  const selectedVariant = useMemo(() => {
    if (!selectedProduct || !form.variantId) return null;
    return (selectedProduct.variants || []).find((v) => v._id === form.variantId) || null;
  }, [selectedProduct, form.variantId]);

  const activeRegularPrice = Number(
    selectedVariant?.regularPrice || selectedProduct?.regularPrice || 0
  );

  const availableColors = useMemo(
    () => getAvailableColors(selectedProduct),
    [selectedProduct]
  );

  const availableImages = useMemo(
    () => getAvailableImages(selectedProduct, form.variantColor, Boolean(form.variantId)),
    [selectedProduct, form.variantColor, form.variantId]
  );

  const handleProductChange = (nextProductId) => {
    const product = products.find((p) => p._id === nextProductId);
    if (!product) {
      setForm((prev) => ({ ...prev, product: nextProductId }));
      return;
    }
    const nextFields = buildVariantFieldsForProduct(product);
    setForm((prev) => ({
      ...prev,
      product: nextProductId,
      variantId: nextFields.variantId,
      variantColor: nextFields.variantColor,
      variantTier: nextFields.variantTier,
      variantHex: nextFields.variantHex,
      image: nextFields.image,
      dealPrice: nextFields.dealPrice,
      discountPercentage: nextFields.discountPercentage,
    }));
  };

  const handleVariantChange = (nextVariantId) => {
    if (!selectedProduct) return;
    if (!nextVariantId) {
      const baseFields = buildVariantFieldsForProduct(selectedProduct, null);
      setForm((prev) => ({
        ...prev,
        variantId: '',
        variantColor: baseFields.variantColor,
        variantTier: '',
        variantHex: baseFields.variantHex,
        image: baseFields.image,
        dealPrice: baseFields.dealPrice,
        discountPercentage: baseFields.discountPercentage,
      }));
      return;
    }

    const chosenVariant = (selectedProduct.variants || []).find((v) => v._id === nextVariantId);
    if (!chosenVariant) return;
    const nextFields = buildVariantFieldsForProduct(selectedProduct, chosenVariant);
    setForm((prev) => ({
      ...prev,
      variantId: nextFields.variantId,
      variantColor: nextFields.variantColor,
      variantTier: nextFields.variantTier,
      variantHex: nextFields.variantHex,
      image: nextFields.image,
      dealPrice: nextFields.dealPrice,
      discountPercentage: nextFields.discountPercentage,
    }));
  };

  const handleColorSelect = (colorEntry) => {
    if (!selectedProduct) return;
    const matchingVariant = (selectedProduct.variants || []).find(
      (v) =>
        String(v?.color || '').trim().toLowerCase() === colorEntry.color.toLowerCase() &&
        (!form.variantTier || String(v?.tier || '').trim() === form.variantTier)
    ) ||
      (selectedProduct.variants || []).find(
        (v) => String(v?.color || '').trim().toLowerCase() === colorEntry.color.toLowerCase()
      );

    const colorFirstImg = getColorGroupImage(selectedProduct, colorEntry.color);
    if (matchingVariant) {
      const nextFields = buildVariantFieldsForProduct(selectedProduct, matchingVariant);
      setForm((prev) => ({
        ...prev,
        variantId: nextFields.variantId,
        variantColor: colorEntry.color,
        variantTier: nextFields.variantTier,
        variantHex: colorEntry.hex || nextFields.variantHex,
        image: colorFirstImg || nextFields.image || prev.image,
        dealPrice: nextFields.dealPrice,
        discountPercentage: nextFields.discountPercentage,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        variantColor: colorEntry.color,
        variantHex: colorEntry.hex || '',
        image: colorFirstImg || prev.image,
      }));
    }
  };

  const handleDealPriceChange = (val) => {
    const numericPrice = Number(val);
    const regular = activeRegularPrice;
    let nextDiscount = form.discountPercentage;
    if (regular > 0 && Number.isFinite(numericPrice) && numericPrice > 0) {
      nextDiscount =
        numericPrice >= regular
          ? '0'
          : String(Math.min(95, Math.round(((regular - numericPrice) / regular) * 100)));
    }
    setForm((prev) => ({
      ...prev,
      dealPrice: val,
      discountPercentage: nextDiscount,
    }));
  };

  const handleDiscountChange = (val) => {
    const pct = Math.min(95, Math.max(0, Number(val) || 0));
    const regular = activeRegularPrice;
    const nextPrice =
      regular > 0 ? String(Math.max(1, Math.round(regular * (1 - pct / 100)))) : form.dealPrice;

    setForm((prev) => ({
      ...prev,
      discountPercentage: val,
      dealPrice: regular > 0 ? nextPrice : prev.dealPrice,
    }));
  };

  const applyDurationPreset = (hours) => {
    setActivePresetHours(hours);
    setForm((prev) => ({
      ...prev,
      endsAt: computeEndsAtFromPreset(prev.startsAt, hours),
    }));
  };

  const handleStartNew = () => {
    setEditingDealId(null);
    setActivePresetHours(24);
    setForm(createDefaultForm(products));
    setPreviewMode('form');
  };

  const handleEditDeal = (deal) => {
    setEditingDealId(deal._id);
    const variantObj = deal.variantId && typeof deal.variantId === 'object' ? deal.variantId : null;
    const variantIdValue = variantObj?._id || (typeof deal.variantId === 'string' ? deal.variantId : '');
    setForm({
      product: deal.product?._id || deal.product || '',
      variantId: variantIdValue,
      variantColor: deal.variantColor || variantObj?.color || '',
      variantTier: deal.variantTier || variantObj?.tier || '',
      variantHex: deal.variantHex || variantObj?.hex || '',
      image: deal.image || deal.product?.images?.[0] || '',
      badgeText: deal.badgeText || 'Deal of the Day',
      headline: deal.headline || '',
      description: deal.description || '',
      dealPrice: String(deal.dealPrice ?? ''),
      discountPercentage: String(deal.discountPercentage ?? 0),
      ctaText: deal.ctaText || 'Grab Deal Now',
      startsAt: toLocalInputValue(deal.startsAt),
      endsAt: toLocalInputValue(deal.endsAt),
      sortOrder: String(deal.sortOrder ?? 0),
      isActive: Boolean(deal.isActive),
    });
    setPreviewMode('form');
    setActivePresetHours(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.product) {
      toast.error('Please select a product');
      return;
    }
    if (!form.dealPrice || Number(form.dealPrice) < 1) {
      toast.error('Please enter a valid deal price');
      return;
    }
    if (!form.endsAt) {
      toast.error('Please set a countdown end date and time');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        product: form.product,
        variantId: form.variantId || null,
        variantColor: form.variantColor || '',
        variantTier: form.variantTier || '',
        variantHex: form.variantHex || '',
        image: form.image || '',
        badgeText: form.badgeText,
        headline: form.headline,
        description: form.description,
        dealPrice: Number(form.dealPrice),
        discountPercentage: Number(form.discountPercentage || 0),
        ctaText: form.ctaText,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
        endsAt: new Date(form.endsAt).toISOString(),
        sortOrder: Number(form.sortOrder || 0),
        isActive: form.isActive,
      };

      if (editingDealId) {
        const { data } = await axiosInstance.put(`/admin/deals/${editingDealId}`, payload);
        toast.success(data.message || 'Deal updated');
      } else {
        const { data } = await axiosInstance.post('/admin/deals', payload);
        toast.success(data.message || 'Deal created');
      }

      const fresh = await fetchModalData();
      applyModalData(fresh);
      setEditingDealId(null);
      setForm(createDefaultForm(fresh.loadedProducts));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save deal');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (dealId) => {
    try {
      const { data } = await axiosInstance.patch(`/admin/deals/${dealId}/toggle-status`);
      toast.success(data.message);
      setDeals((prev) => prev.map((d) => (d._id === dealId ? data.deal : d)));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update deal status');
    }
  };

  const handleDelete = async (dealId) => {
    try {
      const { data } = await axiosInstance.delete(`/admin/deals/${dealId}`);
      toast.success(data.message || 'Deal deleted');
      setDeals((prev) => prev.filter((d) => d._id !== dealId));
      if (editingDealId === dealId) {
        handleStartNew();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete deal');
    }
  };

  const draftPreviewDeal = useMemo(() => {
    if (!selectedProduct) return null;
    return {
      _id: editingDealId || 'draft-preview',
      product: selectedProduct,
      variantId: selectedVariant || null,
      variantColor: form.variantColor,
      variantTier: form.variantTier,
      variantHex: form.variantHex,
      variantRegularPrice: activeRegularPrice,
      image: form.image,
      badgeText: form.badgeText,
      headline: form.headline,
      description: form.description,
      dealPrice: Number(
        form.dealPrice ||
          selectedVariant?.salePrice ||
          selectedProduct.salePrice ||
          selectedProduct.regularPrice
      ),
      discountPercentage: Number(form.discountPercentage || 0),
      ctaText: form.ctaText,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : undefined,
    };
  }, [selectedProduct, selectedVariant, activeRegularPrice, editingDealId, form]);

  const activeBannerDeals = useMemo(
    () =>
      deals.filter(
        (d) =>
          d.isActive &&
          d.product &&
          new Date(d.endsAt).getTime() > nowMs
      ),
    [deals, nowMs]
  );

  const previewDealsList =
    previewMode === 'carousel'
      ? activeBannerDeals
      : draftPreviewDeal
        ? [draftPreviewDeal]
        : [];

  const activeDealPriceNum = Number(form.dealPrice || 0);
  const potentialSavings =
    activeRegularPrice > activeDealPriceNum && activeDealPriceNum > 0
      ? activeRegularPrice - activeDealPriceNum
      : 0;

  if (!isOpen) return null;

  return (
    <div
      className="deal-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="deal-modal-shell deal-bento-shell"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deal-modal-title"
      >
        {/* Top Modal Header */}
        <div className="deal-modal-header">
          <div className="deal-modal-title-group">
            <div className="deal-modal-icon">
              <Flame size={20} />
            </div>
            <div className="deal-title-copy">
              <div className="deal-title-row">
                <h2 id="deal-modal-title">Deal of the Day Manager</h2>
                <span className={`deal-mode-pill ${editingDealId ? 'is-edit' : 'is-create'}`}>
                  {editingDealId ? 'Editing Existing Deal' : 'New Deal Draft'}
                </span>
              </div>
              <p>
                Top Spotlight Bento Workspace — preview storefront banners at full width above 3 focused configuration modules.
              </p>
            </div>
          </div>

          <div className="deal-modal-header-actions">
            {editingDealId && (
              <button type="button" onClick={handleStartNew} className="deal-btn-secondary deal-compact-btn">
                Cancel Edit
              </button>
            )}
            <button type="button" onClick={handleStartNew} className="deal-new-btn">
              <Plus size={14} />
              <span>New Deal</span>
            </button>
            <button
              type="submit"
              form="deal-manager-form"
              disabled={saving || loading}
              className="deal-btn-primary deal-header-save-btn"
            >
              <Save size={14} />
              <span>{saving ? 'Saving...' : editingDealId ? 'Update Deal' : 'Publish Deal'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="deal-modal-close"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {loading && products.length === 0 ? (
          <div style={{ padding: '60px 24px', display: 'flex', justifyContent: 'center' }}>
            <OrbitLoader size="md" label="Loading products and deals..." />
          </div>
        ) : (
          <>
            <div className="deal-bento-scroll">
              {/* Row 1: Full-Width Top Spotlight Preview Stage */}
              <section className="deal-spotlight-stage" aria-label="Live Banner Spotlight Preview">
                <div className="deal-spotlight-topbar">
                  <div className="deal-spotlight-title">
                    <span className="deal-live-dot" aria-hidden="true" />
                    <span>Live Variant 01 Spotlight Preview</span>
                    {previewMode === 'form' && selectedProduct && (
                      <span className="deal-spotlight-edition-pill">
                        {form.variantId && (form.variantColor || form.variantTier)
                          ? [form.variantColor, form.variantTier].filter(Boolean).join(' • ')
                          : 'Base Product'}
                      </span>
                    )}
                  </div>

                  <div className="deal-preview-tabs">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('form')}
                      className={`deal-preview-tab ${previewMode === 'form' ? 'is-active' : ''}`}
                    >
                      Live Form
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('carousel')}
                      className={`deal-preview-tab ${previewMode === 'carousel' ? 'is-active' : ''}`}
                    >
                      All Active ({activeBannerDeals.length})
                    </button>
                  </div>
                </div>

                {previewDealsList.length > 0 ? (
                  <DealOfTheDayBanner deals={previewDealsList} isPreview compact />
                ) : (
                  <div className="deal-spotlight-empty">
                    {previewMode === 'carousel'
                      ? 'No active deals saved yet. Save a deal below to preview the storefront multi-deal switcher.'
                      : 'Select a product in Module 01 below to preview the live Deal of the Day banner.'}
                  </div>
                )}
              </section>

              {/* Row 2: 3-Column Bento Workspace */}
              <form id="deal-manager-form" onSubmit={handleSubmit} className="deal-bento-grid">
                {/* Bento Module 1: Target Product, Edition, Color & Spotlight Image */}
                <section className="deal-bento-card">
                  <div className="deal-bento-card-head">
                    <div className="deal-bento-step">
                      <span className="deal-bento-num">01</span>
                      <Package size={15} />
                      <h3>Target &amp; Media</h3>
                    </div>
                    {selectedProduct && (
                      <span className="deal-selected-pill" title={selectedProduct.name}>
                        {selectedProduct.name}
                      </span>
                    )}
                  </div>

                  <div className="deal-bento-card-body">
                    <div className="deal-field">
                      <label htmlFor="deal-product-search">Find Product</label>
                      <div className="deal-product-filter-row">
                        <div className="deal-product-search-wrap">
                          <Search size={14} className="deal-product-search-icon" />
                          <input
                            id="deal-product-search"
                            type="text"
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            placeholder="Search name, brand, or SKU..."
                          />
                          {productSearch && (
                            <button
                              type="button"
                              onClick={() => setProductSearch('')}
                              className="deal-product-search-clear"
                              aria-label="Clear product search"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>

                        <select
                          aria-label="Filter target products by category"
                          value={productCategoryFilter}
                          onChange={(e) => setProductCategoryFilter(e.target.value)}
                          className="deal-product-cat-select"
                        >
                          <option value="all">All Categories</option>
                          {categories.map((cat) => (
                            <option key={cat._id} value={cat._id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="deal-product-picker-list" role="listbox" aria-label="Target products">
                      {filteredProducts.length === 0 ? (
                        <div className="deal-product-picker-empty">
                          <span>No matching products found.</span>
                          {(productSearch || productCategoryFilter !== 'all') && (
                            <button
                              type="button"
                              onClick={() => {
                                setProductSearch('');
                                setProductCategoryFilter('all');
                              }}
                              className="deal-preset-chip"
                            >
                              Reset Filters
                            </button>
                          )}
                        </div>
                      ) : (
                        filteredProducts.map((p) => {
                          const isSelected = p._id === form.product;
                          const thumb = p.images?.[0] || '';
                          return (
                            <button
                              key={p._id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => handleProductChange(p._id)}
                              className={`deal-product-option ${isSelected ? 'is-selected' : ''}`}
                            >
                              <div className="deal-product-option-left">
                                {thumb && (
                                  <img
                                    src={thumb}
                                    alt={p.name}
                                    className="deal-product-option-thumb"
                                  />
                                )}
                                <div className="deal-product-option-copy">
                                  <strong>{p.name}</strong>
                                  <span>
                                    {p.category?.name || 'Uncategorized'}
                                    {p.sku ? ` • ${p.sku}` : ''} • ₹
                                    {(p.salePrice || 0).toLocaleString('en-IN')}
                                  </span>
                                </div>
                              </div>
                              {isSelected && (
                                <span className="deal-product-option-check" aria-hidden="true">
                                  <Check size={13} />
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>

                    {selectedProduct && (
                      <>
                        {(selectedProduct.variants || []).length > 0 && (
                          <div className="deal-field">
                            <div className="deal-field-head-inline">
                              <label htmlFor="deal-variant-select">Edition (Base vs Variant)</label>
                              <button
                                type="button"
                                onClick={() => handleVariantChange('')}
                                className={`deal-base-quick-btn ${!form.variantId ? 'is-active' : ''}`}
                              >
                                Base Product
                              </button>
                            </div>
                            <select
                              id="deal-variant-select"
                              value={form.variantId}
                              onChange={(e) => handleVariantChange(e.target.value)}
                            >
                              <option value="">
                                Base Product — ₹{(selectedProduct.salePrice || 0).toLocaleString('en-IN')} (MRP ₹
                                {(selectedProduct.regularPrice || 0).toLocaleString('en-IN')})
                              </option>
                              {selectedProduct.variants.map((v) => (
                                <option key={v._id} value={v._id}>
                                  {[v.color || 'Default', v.tier || 'Standard'].join(' • ')} — ₹
                                  {(v.salePrice || 0).toLocaleString('en-IN')} (Stock: {v.stock ?? 0})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {Boolean(form.variantId) && availableColors.length > 0 && (
                          <div className="deal-field">
                            <label>Color Swatch</label>
                            <div className="deal-color-row">
                              {availableColors.map((entry) => {
                                const isColorActive =
                                  form.variantColor.toLowerCase() === entry.color.toLowerCase();
                                return (
                                  <button
                                    key={entry.color}
                                    type="button"
                                    onClick={() => handleColorSelect(entry)}
                                    className={`deal-color-chip ${isColorActive ? 'is-selected' : ''}`}
                                  >
                                    <span
                                      className="deal-color-dot"
                                      style={{ backgroundColor: entry.hex || '#94a3b8' }}
                                      aria-hidden="true"
                                    />
                                    <span>{entry.color}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {availableImages.length > 0 && (
                          <div className="deal-field">
                            <label>
                              Spotlight Image (
                              {form.variantId && form.variantColor
                                ? `${form.variantColor} Only`
                                : 'Base Product Only'}
                              )
                            </label>
                            <div className="deal-image-picker-grid">
                              {availableImages.map((imgUrl, idx) => {
                                const isImgActive = form.image === imgUrl;
                                return (
                                  <button
                                    key={`${imgUrl}-${idx}`}
                                    type="button"
                                    onClick={() => setForm((p) => ({ ...p, image: imgUrl }))}
                                    className={`deal-image-option ${isImgActive ? 'is-selected' : ''}`}
                                    aria-label={`Select banner image ${idx + 1}`}
                                  >
                                    <img src={imgUrl} alt={`Option ${idx + 1}`} />
                                    {isImgActive && (
                                      <span className="deal-image-check" aria-hidden="true">
                                        <Check size={11} />
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </section>

                {/* Bento Module 2: Pricing, Slider & Countdown */}
                <section className="deal-bento-card">
                  <div className="deal-bento-card-head">
                    <div className="deal-bento-step">
                      <span className="deal-bento-num">02</span>
                      <Clock size={15} />
                      <h3>Pricing &amp; Countdown</h3>
                    </div>
                    {activeRegularPrice > 0 && (
                      <span className="deal-mrp-pill">
                        MRP ₹{activeRegularPrice.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  <div className="deal-bento-card-body">
                    <div className="deal-form-grid">
                      <div className="deal-field">
                        <label htmlFor="deal-price">Deal Price (₹)</label>
                        <input
                          id="deal-price"
                          type="number"
                          min={1}
                          value={form.dealPrice}
                          onChange={(e) => handleDealPriceChange(e.target.value)}
                          required
                        />
                      </div>

                      <div className="deal-field">
                        <label htmlFor="deal-discount">Discount (% OFF)</label>
                        <input
                          id="deal-discount"
                          type="number"
                          min={0}
                          max={95}
                          value={form.discountPercentage}
                          onChange={(e) => handleDiscountChange(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="deal-slider-box">
                      <div className="deal-slider-head">
                        <span>Quick Discount Slider</span>
                        <strong>
                          {form.discountPercentage || 0}% OFF
                          {potentialSavings > 0
                            ? ` • Save ₹${potentialSavings.toLocaleString('en-IN')}`
                            : ''}
                        </strong>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={85}
                        aria-label="Quick discount percentage slider"
                        value={Math.min(85, Math.max(0, Number(form.discountPercentage || 0)))}
                        onChange={(e) => handleDiscountChange(e.target.value)}
                        className="deal-discount-range"
                      />
                    </div>

                    <div className="deal-field">
                      <label>Quick Countdown Duration</label>
                      <div className="deal-presets-row">
                        {[
                          { label: '+6h', hours: 6 },
                          { label: '+12h', hours: 12 },
                          { label: '+24h', hours: 24 },
                          { label: '+48h', hours: 48 },
                          { label: '+7 Days', hours: 168 },
                        ].map((preset) => (
                          <button
                            key={preset.hours}
                            type="button"
                            onClick={() => applyDurationPreset(preset.hours)}
                            className={`deal-preset-chip ${
                              activePresetHours === preset.hours ? 'is-active' : ''
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="deal-form-grid">
                      <div className="deal-field deal-col-span-2">
                        <label htmlFor="deal-starts-at">Starts At</label>
                        <input
                          id="deal-starts-at"
                          type="datetime-local"
                          value={form.startsAt}
                          onChange={(e) => {
                            setActivePresetHours(null);
                            setForm((p) => ({ ...p, startsAt: e.target.value }));
                          }}
                        />
                      </div>

                      <div className="deal-field deal-col-span-2">
                        <label htmlFor="deal-ends-at">Countdown Ends At</label>
                        <input
                          id="deal-ends-at"
                          type="datetime-local"
                          value={form.endsAt}
                          onChange={(e) => {
                            setActivePresetHours(null);
                            setForm((p) => ({ ...p, endsAt: e.target.value }));
                          }}
                          required
                        />
                      </div>

                      <div className="deal-field">
                        <label htmlFor="deal-sort-order">Display Order</label>
                        <input
                          id="deal-sort-order"
                          type="number"
                          value={form.sortOrder}
                          onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
                        />
                      </div>

                      <div className="deal-field" style={{ justifyContent: 'flex-end' }}>
                        <label
                          className="deal-toggle-row"
                          style={{ cursor: 'pointer', textTransform: 'none', letterSpacing: 0 }}
                        >
                          <div className="deal-toggle-copy">
                            <strong>Active</strong>
                            <span>Show live</span>
                          </div>
                          <input
                            type="checkbox"
                            checked={form.isActive}
                            onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                            style={{ width: 16, height: 16, accentColor: '#ff5722' }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Bento Module 3: Storefront Copy & Configured Deals Queue */}
                <section className="deal-bento-card">
                  <div className="deal-bento-card-head">
                    <div className="deal-bento-step">
                      <span className="deal-bento-num">03</span>
                      <Sparkles size={15} />
                      <h3>Copy &amp; Deals Queue</h3>
                    </div>
                    <span className="deal-queue-count-pill">
                      <Layers size={11} />
                      {deals.length} Saved
                    </span>
                  </div>

                  <div className="deal-bento-card-body">
                    <div className="deal-form-grid">
                      <div className="deal-field">
                        <label htmlFor="deal-badge-text">Badge Label</label>
                        <input
                          id="deal-badge-text"
                          type="text"
                          maxLength={40}
                          value={form.badgeText}
                          onChange={(e) => setForm((p) => ({ ...p, badgeText: e.target.value }))}
                          placeholder="Deal of the Day"
                        />
                      </div>

                      <div className="deal-field">
                        <label htmlFor="deal-cta-text">CTA Label</label>
                        <input
                          id="deal-cta-text"
                          type="text"
                          maxLength={40}
                          value={form.ctaText}
                          onChange={(e) => setForm((p) => ({ ...p, ctaText: e.target.value }))}
                          placeholder="Grab Deal Now"
                        />
                      </div>

                      <div className="deal-field deal-col-span-2">
                        <label htmlFor="deal-headline">Custom Headline (Optional)</label>
                        <input
                          id="deal-headline"
                          type="text"
                          maxLength={120}
                          value={form.headline}
                          onChange={(e) => setForm((p) => ({ ...p, headline: e.target.value }))}
                          placeholder={selectedProduct?.name || 'Defaults to product name'}
                        />
                      </div>

                      <div className="deal-field deal-col-span-2">
                        <label htmlFor="deal-description">Custom Subtitle (Optional)</label>
                        <textarea
                          id="deal-description"
                          rows={2}
                          maxLength={280}
                          value={form.description}
                          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                          placeholder="Defaults to product description if left blank"
                        />
                      </div>
                    </div>

                    <div className="deal-queue-divider">
                      <span>Configured Deals ({deals.length})</span>
                    </div>

                    {deals.length === 0 ? (
                      <div className="deal-queue-empty">
                        No deals configured yet. Fill Modules 01–03 and publish your first Deal of the Day.
                      </div>
                    ) : (
                      <div className="deal-list-scroll">
                        {deals.map((deal) => {
                          const status = getDealStatus(deal, nowMs);
                          const img = deal.image || deal.product?.images?.[0] || '';
                          const variantSummary = [deal.variantColor, deal.variantTier]
                            .filter(Boolean)
                            .join(' • ');
                          return (
                            <div
                              key={deal._id}
                              className={`deal-list-item ${editingDealId === deal._id ? 'is-editing' : ''}`}
                            >
                              <div className="deal-list-main">
                                {img && (
                                  <img
                                    src={img}
                                    alt={deal.product?.name || 'Deal product'}
                                    className="deal-list-thumb"
                                  />
                                )}
                                <div className="deal-list-copy">
                                  <strong>{deal.headline || deal.product?.name || 'Product Deal'}</strong>
                                  <div className="deal-list-sub">
                                    <span className={`deal-status-chip ${status.cls}`}>
                                      {status.label}
                                    </span>
                                    {variantSummary && <span>{variantSummary} •</span>}
                                    <span>₹{(deal.dealPrice || 0).toLocaleString('en-IN')}</span>
                                    {deal.discountPercentage > 0 && (
                                      <span>• {deal.discountPercentage}% OFF</span>
                                    )}
                                    <span>• #{deal.sortOrder ?? 0}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="deal-list-actions">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(deal._id)}
                                  className="deal-icon-btn"
                                  title={deal.isActive ? 'Pause deal' : 'Activate deal'}
                                >
                                  <Power size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEditDeal(deal)}
                                  className="deal-icon-btn"
                                  title="Edit deal"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(deal._id)}
                                  className="deal-icon-btn danger"
                                  title="Delete deal"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              </form>
            </div>

            {/* Bottom Sticky Footer Bar */}
            <div className="deal-bento-footer">
              <div className="deal-footer-summary">
                {selectedProduct ? (
                  <>
                    <span className="deal-footer-product">{selectedProduct.name}</span>
                    <span className="deal-footer-dot">&bull;</span>
                    <span>
                      {form.variantId && (form.variantColor || form.variantTier)
                        ? [form.variantColor, form.variantTier].filter(Boolean).join(' • ')
                        : 'Base Product'}
                    </span>
                    <span className="deal-footer-dot">&bull;</span>
                    <strong className="deal-footer-price">
                      ₹{Number(form.dealPrice || 0).toLocaleString('en-IN')}
                    </strong>
                  </>
                ) : (
                  <span>Select a product to configure Deal of the Day</span>
                )}
              </div>

              <div className="deal-form-actions" style={{ paddingTop: 0 }}>
                <button type="button" onClick={onClose} className="deal-btn-secondary">
                  Close
                </button>
                <button
                  type="submit"
                  form="deal-manager-form"
                  disabled={saving}
                  className="deal-btn-primary"
                >
                  <Save size={14} />
                  {saving
                    ? 'Saving...'
                    : editingDealId
                      ? 'Update Deal'
                      : 'Save Deal of the Day'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
