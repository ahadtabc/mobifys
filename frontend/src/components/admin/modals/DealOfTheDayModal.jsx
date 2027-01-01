// DealOfTheDayModal: manage and preview Deal of the Day banners

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Flame, Plus, Save, X } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import DealOfTheDayBanner from '@/components/user/home/DealOfTheDayBanner';
import TimelessLoader from '@/components/common/TimelessLoader';
import { getColorGroupImage } from '@/utils/productHelpers';
import DealTargetModule from './dealOfTheDay/DealTargetModule';
import DealPricingModule from './dealOfTheDay/DealPricingModule';
import DealCopyAndQueueModule from './dealOfTheDay/DealCopyAndQueueModule';
import {
  buildVariantFieldsForProduct,
  computeEndsAtFromPreset,
  createDefaultDealForm,
  getAvailableColors,
  getAvailableImages,
  toLocalInputValue,
} from './dealOfTheDay/dealOfTheDayHelpers';
import '@/styles/components/admin/modals/DealOfTheDayModal.css';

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
  const [form, setForm] = useState(() => createDefaultDealForm([]));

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
    setForm((prev) => (prev.product ? prev : createDefaultDealForm(loadedProducts)));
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
      if (event.key === 'Escape') onClose();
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
      if (productCategoryFilter !== 'all' && catId !== productCategoryFilter) return false;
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

  const availableColors = useMemo(() => getAvailableColors(selectedProduct), [selectedProduct]);
  const availableImages = useMemo(
    () => getAvailableImages(selectedProduct, form.variantColor, Boolean(form.variantId)),
    [selectedProduct, form.variantColor, form.variantId]
  );

  // --- Event Handlers ---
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
    const matchingVariant =
      (selectedProduct.variants || []).find(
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
    setForm((prev) => ({ ...prev, dealPrice: val, discountPercentage: nextDiscount }));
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
    setForm(createDefaultDealForm(products));
    setPreviewMode('form');
  };

  const handleEditDeal = (deal) => {
    setEditingDealId(deal._id);
    const variantObj = deal.variantId && typeof deal.variantId === 'object' ? deal.variantId : null;
    const variantIdValue =
      variantObj?._id || (typeof deal.variantId === 'string' ? deal.variantId : '');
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
    if (!form.product) return toast.error('Please select a product');
    if (!form.dealPrice || Number(form.dealPrice) < 1) return toast.error('Please enter a valid deal price');
    if (!form.endsAt) return toast.error('Please set a countdown end date and time');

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

      const fresh = await fetchModalData().catch(() => null);
      if (fresh) {
        applyModalData(fresh);
        setForm(createDefaultDealForm(fresh.loadedProducts));
      }
      setEditingDealId(null);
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
      if (editingDealId === dealId) handleStartNew();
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
        (d) => d.isActive && d.product && new Date(d.endsAt).getTime() > nowMs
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
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="deal-modal-shell deal-bento-shell"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deal-modal-title"
      >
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
                Top Spotlight Bento Workspace â€” preview storefront banners at full width above 3 focused configuration modules.
              </p>
            </div>
          </div>

          <div className="deal-modal-header-actions">
            {editingDealId && (
              <button
                type="button"
                onClick={handleStartNew}
                className="deal-btn-secondary deal-compact-btn"
              >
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
            <TimelessLoader size="md" label="Loading products and deals..." />
          </div>
        ) : (
          <>
            <div className="deal-bento-scroll">
              <section className="deal-spotlight-stage" aria-label="Live Banner Spotlight Preview">
                <div className="deal-spotlight-topbar">
                  <div className="deal-spotlight-title">
                    <span className="deal-live-dot" aria-hidden="true" />
                    <span>Live Variant 01 Spotlight Preview</span>
                    {previewMode === 'form' && selectedProduct && (
                      <span className="deal-spotlight-edition-pill">
                        {form.variantId && (form.variantColor || form.variantTier)
                          ? [form.variantColor, form.variantTier].filter(Boolean).join(' â€¢ ')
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

              <form id="deal-manager-form" onSubmit={handleSubmit} className="deal-bento-grid">
                <DealTargetModule
                  form={form}
                  setForm={setForm}
                  selectedProduct={selectedProduct}
                  filteredProducts={filteredProducts}
                  categories={categories}
                  productSearch={productSearch}
                  setProductSearch={setProductSearch}
                  productCategoryFilter={productCategoryFilter}
                  setProductCategoryFilter={setProductCategoryFilter}
                  availableColors={availableColors}
                  availableImages={availableImages}
                  handleProductChange={handleProductChange}
                  handleVariantChange={handleVariantChange}
                  handleColorSelect={handleColorSelect}
                />

                <DealPricingModule
                  form={form}
                  setForm={setForm}
                  activeRegularPrice={activeRegularPrice}
                  potentialSavings={potentialSavings}
                  activePresetHours={activePresetHours}
                  setActivePresetHours={setActivePresetHours}
                  handleDealPriceChange={handleDealPriceChange}
                  handleDiscountChange={handleDiscountChange}
                  applyDurationPreset={applyDurationPreset}
                />

                <DealCopyAndQueueModule
                  form={form}
                  setForm={setForm}
                  selectedProduct={selectedProduct}
                  deals={deals}
                  nowMs={nowMs}
                  editingDealId={editingDealId}
                  handleToggleStatus={handleToggleStatus}
                  handleEditDeal={handleEditDeal}
                  handleDelete={handleDelete}
                />
              </form>
            </div>

            <div className="deal-bento-footer">
              <div className="deal-footer-summary">
                {selectedProduct ? (
                  <>
                    <span className="deal-footer-product">{selectedProduct.name}</span>
                    <span className="deal-footer-dot">&bull;</span>
                    <span>
                      {form.variantId && (form.variantColor || form.variantTier)
                        ? [form.variantColor, form.variantTier].filter(Boolean).join(' â€¢ ')
                        : 'Base Product'}
                    </span>
                    <span className="deal-footer-dot">&bull;</span>
                    <strong className="deal-footer-price">
                      â‚¹{Number(form.dealPrice || 0).toLocaleString('en-IN')}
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
