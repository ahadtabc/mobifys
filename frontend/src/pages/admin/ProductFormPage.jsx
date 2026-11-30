import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import {
  ArrowLeft,
  Check,
  Upload,
  Crop,
  Trash2,
  Plus,
  Layers,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../api/axiosInstance';
import ImageCropperModal from '../../components/admin/ImageCropperModal';
import MobifysSelect from '../../components/MobifysSelect';
import { toastFirstFormError } from '../../utils/formValidation';
import './CategoryFormPage.css';
import './ProductFormPage.css';

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [loadingData, setLoadingData] = useState(isEdit);

  // Gallery items: { id, url, file (null if already on S3/server), sourceFile (original file for re-crop) }
  const [gallery, setGallery] = useState([]);
  const [cropQueue, setCropQueue] = useState([]);
  const [recropIndex, setRecropIndex] = useState(null);
  const fileInputRef = useRef(null);

  // Variants modal
  const [variants, setVariants] = useState([]);
  const [showVariantsModal, setShowVariantsModal] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: '',
      sku: '',
      brand: '',
      category: '',
      regularPrice: '',
      salePrice: '',
      stock: '10',
      maxOrderQuantity: '5',
      description: '',
      highlightsText: '',
      isListed: true,
      isFeatured: false,
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const watchedRegular = Number(useWatch({ control, name: 'regularPrice', defaultValue: 0 })) || 0;
  const watchedSale = Number(useWatch({ control, name: 'salePrice', defaultValue: 0 })) || 0;
  const watchedIsListed = useWatch({ control, name: 'isListed', defaultValue: true });
  const watchedIsFeatured = useWatch({ control, name: 'isFeatured', defaultValue: false });

  const savingsAmount = Math.max(0, watchedRegular - watchedSale);
  const discountPct =
    watchedRegular > 0 && watchedSale > 0 && watchedSale <= watchedRegular
      ? Math.round((savingsAmount / watchedRegular) * 100)
      : 0;

  useEffect(() => {
    axiosInstance
      .get('/admin/categories', { params: { limit: 100 } })
      .then(({ data }) => setCategories(data.categories || []))
      .catch(() => toast.error('Failed to load categories'));
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    axiosInstance
      .get(`/admin/products/${id}`)
      .then(({ data }) => {
        const p = data.product;
        reset({
          name: p.name || '',
          sku: p.sku || '',
          brand: p.brand || '',
          category: p.category?._id || p.category || '',
          regularPrice: String(p.regularPrice || ''),
          salePrice: String(p.salePrice || ''),
          stock: String(p.stock ?? 0),
          maxOrderQuantity: String(p.maxOrderQuantity ?? 5),
          description: p.description || '',
          highlightsText: Array.isArray(p.highlights) ? p.highlights.join('\n') : '',
          isListed: Boolean(p.isListed),
          isFeatured: Boolean(p.isFeatured),
        });
        setGallery(
          (p.images || []).map((url, idx) => ({
            id: `existing-${idx}-${url}`,
            url,
            file: null,
            sourceFile: null,
          }))
        );
        setVariants(p.variants || []);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Failed to load product');
        navigate('/admin/products');
      })
      .finally(() => setLoadingData(false));
  }, [id, isEdit, reset, navigate]);

  const handleFilesSelected = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (!selected.length) return;

    const validImages = selected.filter((f) => f.type.startsWith('image/'));
    if (validImages.length !== selected.length) {
      toast.error('Only image files (JPG, PNG, WebP) are supported');
    }

    const remainingSlots = 8 - gallery.length;
    if (remainingSlots <= 0) {
      toast.error('Maximum 8 product images allowed');
      return;
    }

    setRecropIndex(null);
    setCropQueue(validImages.slice(0, remainingSlots));
  };

  const handleCroppedResult = (croppedFile, previewUrl) => {
    const originalFile = cropQueue[0];

    if (recropIndex !== null) {
      setGallery((prev) =>
        prev.map((item, idx) =>
          idx === recropIndex
            ? { ...item, url: previewUrl, file: croppedFile, sourceFile: originalFile }
            : item
        )
      );
      setRecropIndex(null);
      setCropQueue([]);
      return;
    }

    setGallery((prev) => [
      ...prev,
      {
        id: `new-${Date.now()}-${Math.random()}`,
        url: previewUrl,
        file: croppedFile,
        sourceFile: originalFile,
      },
    ]);
    setCropQueue((prev) => prev.slice(1));
  };

  const handleCancelCrop = () => {
    setRecropIndex(null);
    setCropQueue((prev) => prev.slice(1));
  };

  const handleRecropSlot = (index) => {
    const target = gallery[index];
    if (!target?.sourceFile) {
      toast('Upload a replacement image to crop existing server images');
      return;
    }
    setRecropIndex(index);
    setCropQueue([target.sourceFile]);
  };

  const handleRemoveSlot = (index) => {
    setGallery((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addVariantRow = () => {
    setVariants((prev) => [
      ...prev,
      {
        color: '',
        tier: 'Standard',
        sku: '',
        regularPrice: watchedRegular || 0,
        salePrice: watchedSale || 0,
        stock: 5,
      },
    ]);
  };

  const updateVariantField = (idx, key, val) => {
    setVariants((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
    );
  };

  const removeVariantRow = (idx) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const onSubmit = async (values) => {
    if (gallery.length < 3) {
      toast.error('Please upload and crop at least 3 product images');
      return;
    }

    if (Number(values.salePrice) > Number(values.regularPrice)) {
      toast.error('Sale price cannot exceed Regular price (MRP)');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('name', values.name.trim());
      if (values.sku.trim()) formData.append('sku', values.sku.trim().toUpperCase());
      formData.append('brand', values.brand.trim());
      formData.append('category', values.category);
      formData.append('regularPrice', String(Number(values.regularPrice)));
      formData.append('salePrice', String(Number(values.salePrice)));
      formData.append('stock', String(parseInt(values.stock, 10) || 0));
      formData.append('maxOrderQuantity', String(parseInt(values.maxOrderQuantity, 10) || 5));
      formData.append('description', values.description.trim());
      formData.append('highlights', values.highlightsText);
      formData.append('isListed', String(Boolean(values.isListed)));
      formData.append('isFeatured', String(Boolean(values.isFeatured)));
      formData.append('variants', JSON.stringify(variants));

      if (isEdit) {
        const existingUrls = gallery.filter((g) => !g.file).map((g) => g.url);
        formData.append('existingImages', JSON.stringify(existingUrls));
      }

      gallery.forEach((item) => {
        if (item.file) {
          formData.append('images', item.file);
        }
      });

      if (isEdit) {
        const { data } = await axiosInstance.put(`/admin/products/${id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      } else {
        const { data } = await axiosInstance.post('/admin/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      }

      navigate('/admin/products');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product');
    }
  };

  if (loadingData) {
    return <div style={{ fontSize: '12px', color: '#6b7280' }}>Loading product...</div>;
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit, toastFirstFormError)}
      className="prod-form-page"
      noValidate
    >
      <div className="prod-form-header">
        <div>
          <h1>{isEdit ? 'Edit Product' : 'Add Product'}</h1>
          <p>Create or update catalog item with cropped gallery images and inventory parameters</p>
        </div>

        <Link to="/admin/products" className="btn-back-users">
          <ArrowLeft size={14} /> Back to Products
        </Link>
      </div>

      {/* Section 01: Basic Information */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">01</span>
            <div>
              <h2>Basic Information</h2>
              <p className="cat-section-sub">Primary catalog identifiers and storefront visibility</p>
            </div>
          </div>
        </div>

        <div className="cat-two-col">
          <div className="cat-field">
            <label htmlFor="prod-name">Product Name *</label>
            <input
              id="prod-name"
              type="text"
              maxLength={120}
              placeholder="e.g. Tesla Optimus Gen 2"
              className={`cat-input ${errors.name ? 'has-error' : ''}`}
              {...register('name', {
                required: 'Product name is required',
                minLength: { value: 2, message: 'Minimum 2 characters required' },
              })}
            />
            {errors.name && <p className="field-error-text">{errors.name.message}</p>}
          </div>

          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="prod-sku">SKU / Model Code</label>
              <input
                id="prod-sku"
                type="text"
                placeholder="Auto-generated if blank"
                className="cat-input"
                {...register('sku')}
              />
            </div>

            <div className="cat-field">
              <label htmlFor="prod-brand">Brand</label>
              <input
                id="prod-brand"
                type="text"
                placeholder="e.g. Tesla, Robolta"
                className="cat-input"
                {...register('brand')}
              />
            </div>
          </div>
        </div>

        <div className="prod-three-col">
          <div className="cat-field">
            <label htmlFor="prod-category">Category *</label>
            <Controller
              name="category"
              control={control}
              rules={{ required: 'Please select a category' }}
              render={({ field }) => (
                <MobifysSelect
                  id="prod-category"
                  variant="field"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  hasError={Boolean(errors.category)}
                  placeholder="Select Category"
                  ariaLabel="Select product category"
                  options={categories.map((cat) => ({
                    value: cat._id,
                    label: cat.name,
                  }))}
                />
              )}
            />
            {errors.category && <p className="field-error-text">{errors.category.message}</p>}
          </div>

          <div className="cat-toggle-card">
            <div>
              <strong>Status ({watchedIsListed ? 'Active' : 'Draft'})</strong>
              <span>Visible to storefront buyers</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={watchedIsListed}
              onClick={() => setValue('isListed', !watchedIsListed)}
              className={`switch-toggle ${watchedIsListed ? 'is-on' : ''}`}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="cat-toggle-card">
            <div>
              <strong>Featured Product</strong>
              <span>Promote on homepage showcase</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={watchedIsFeatured}
              onClick={() => setValue('isFeatured', !watchedIsFeatured)}
              className={`switch-toggle ${watchedIsFeatured ? 'is-on' : ''}`}
            >
              <span className="switch-thumb" />
            </button>
          </div>
        </div>
      </div>

      {/* Section 02: Pricing & Discount Configuration */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">02</span>
            <div>
              <h2>Pricing &amp; Discount Configuration</h2>
              <p className="cat-section-sub">Define MRP, storefront sale price, and customer savings</p>
            </div>
          </div>
          <span className="cat-field-hint">Currency: INR (₹)</span>
        </div>

        <div className="cat-two-col">
          <div className="cat-field">
            <label htmlFor="prod-mrp">MRP / Original Price (₹) *</label>
            <input
              id="prod-mrp"
              type="number"
              min="1"
              step="1"
              placeholder="549999"
              className={`cat-input ${errors.regularPrice ? 'has-error' : ''}`}
              {...register('regularPrice', {
                required: 'Regular price (MRP) is required',
                min: { value: 1, message: 'Price must be greater than 0' },
              })}
            />
            {errors.regularPrice && (
              <p className="field-error-text">{errors.regularPrice.message}</p>
            )}
          </div>

          <div className="cat-field">
            <label htmlFor="prod-sale">Sale / Offer Price (₹) *</label>
            <input
              id="prod-sale"
              type="number"
              min="1"
              step="1"
              placeholder="499999"
              className={`cat-input ${errors.salePrice ? 'has-error' : ''}`}
              {...register('salePrice', {
                required: 'Sale price is required',
                min: { value: 1, message: 'Sale price must be greater than 0' },
              })}
            />
            {errors.salePrice && <p className="field-error-text">{errors.salePrice.message}</p>}
          </div>
        </div>

        <div className="live-price-preview-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span className="live-preview-badge">LIVE CUSTOMER PREVIEW</span>
            <strong style={{ fontSize: '18px' }}>
              ₹{watchedSale.toLocaleString('en-IN')}
            </strong>
            {watchedRegular > watchedSale && (
              <span style={{ fontSize: '13px', color: '#9ca3af', textDecoration: 'line-through' }}>
                ₹{watchedRegular.toLocaleString('en-IN')}
              </span>
            )}
          </div>
          {savingsAmount > 0 && (
            <span className="live-savings-pill">
              Save ₹{savingsAmount.toLocaleString('en-IN')} ({discountPct}% OFF)
            </span>
          )}
        </div>
      </div>

      {/* Section 03: Product Media & Gallery (Minimum 3 Cropped Images) */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">03</span>
            <div>
              <h2>Product Media &amp; Gallery (Minimum 3 Required)</h2>
              <p className="cat-section-sub">
                Each uploaded photo is cropped &amp; resized before upload to S3
              </p>
            </div>
          </div>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: gallery.length >= 3 ? '#059669' : '#dc2626',
            }}
          >
            {gallery.length} of 8 uploaded (min 3)
          </span>
        </div>

        <div className="gallery-grid">
          {gallery.map((item, idx) => (
            <div
              key={item.id}
              className={`gallery-slot-card ${idx === 0 ? 'is-cover' : ''}`}
            >
              {idx === 0 && <span className="gallery-cover-tag">COVER</span>}
              <img src={item.url} alt={`Product ${idx + 1}`} className="gallery-slot-img" />
              <div className="gallery-slot-actions">
                {item.sourceFile && (
                  <button
                    type="button"
                    onClick={() => handleRecropSlot(idx)}
                    className="gallery-slot-btn"
                  >
                    <Crop size={12} /> Crop
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveSlot(idx)}
                  className="gallery-slot-btn danger"
                >
                  <Trash2 size={12} /> Remove
                </button>
              </div>
            </div>
          ))}

          {gallery.length < 8 && (
            <label className="gallery-add-tile">
              <Upload size={22} color="#ff5722" />
              <strong>Add &amp; Crop Images</strong>
              <span>Select 1 or more photos (PNG, JPG, WebP)</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFilesSelected}
                style={{ display: 'none' }}
              />
            </label>
          )}
        </div>
      </div>

      {/* Section 04: Inventory & Variants */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">04</span>
            <div>
              <h2>Inventory Units &amp; Variant Matrix</h2>
              <p className="cat-section-sub">Stock quantity, max cart limit, and optional color/tier variants</p>
            </div>
          </div>
        </div>

        <div className="cat-two-col">
          <div className="cat-two-col">
            <div className="cat-field">
              <label htmlFor="prod-stock">Available Stock Quantity *</label>
              <input
                id="prod-stock"
                type="number"
                min="0"
                step="1"
                className={`cat-input ${errors.stock ? 'has-error' : ''}`}
                {...register('stock', {
                  required: 'Stock quantity is required',
                  min: { value: 0, message: 'Stock cannot be negative' },
                })}
              />
              {errors.stock && <p className="field-error-text">{errors.stock.message}</p>}
            </div>

            <div className="cat-field">
              <label htmlFor="prod-max-qty">Max Qty Per Order</label>
              <input
                id="prod-max-qty"
                type="number"
                min="1"
                max="20"
                className="cat-input"
                {...register('maxOrderQuantity')}
              />
            </div>
          </div>

          <div className="variants-summary-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '12px' }}>
                Color &amp; Tier Variants ({variants.length} configured)
              </strong>
              <button
                type="button"
                onClick={() => setShowVariantsModal(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ff5722',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <Layers size={13} /> Manage Variants
              </button>
            </div>
            {variants.length === 0 ? (
              <span style={{ fontSize: '11px', color: '#6b7280' }}>
                Optional: configure finish colors or Standard/Pro packages.
              </span>
            ) : (
              <div className="variant-chip-list">
                {variants.map((v, idx) => (
                  <span key={idx} className="variant-chip">
                    {v.color || 'Default'} ({v.tier || 'Standard'}) • {v.stock} units
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 05: Description & Highlights */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">05</span>
            <div>
              <h2>Product Description &amp; Highlights</h2>
              <p className="cat-section-sub">Detailed specifications and bullet highlights shown on storefront</p>
            </div>
          </div>
        </div>

        <div className="cat-field">
          <label htmlFor="prod-desc">Full Description *</label>
          <textarea
            id="prod-desc"
            rows={4}
            placeholder="Describe capabilities, sensors, battery life, and warranty..."
            className={`cat-textarea ${errors.description ? 'has-error' : ''}`}
            {...register('description', { required: 'Product description is required' })}
          />
          {errors.description && <p className="field-error-text">{errors.description.message}</p>}
        </div>

        <div className="cat-field">
          <label htmlFor="prod-highlights">Key Highlights (One per line)</label>
          <textarea
            id="prod-highlights"
            rows={3}
            placeholder={'28 Degrees of Freedom\n4-Hour Continuous Runtime\nLiDAR + Stereo Vision Navigation'}
            className="cat-textarea"
            {...register('highlightsText')}
          />
        </div>
      </div>

      <div className="cat-form-footer">
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          Minimum 3 cropped images required before publishing.
        </span>
        <div className="cat-form-footer-actions">
          <Link to="/admin/products" className="btn-secondary-outline">
            Cancel
          </Link>
          <button type="submit" disabled={isSubmitting} className="btn-add-category">
            <Check size={15} />
            {isSubmitting ? 'Saving...' : isEdit ? 'Update Product' : 'Publish Product'}
          </button>
        </div>
      </div>

      {/* Image Cropper Modal */}
      <ImageCropperModal
        file={cropQueue[0] || null}
        onCancel={handleCancelCrop}
        onCropped={handleCroppedResult}
      />

      {/* Variants Matrix Modal (matching Figma) */}
      {showVariantsModal && (
        <div
          className="crop-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowVariantsModal(false);
          }}
        >
          <div className="variants-modal-card" role="dialog" aria-modal="true">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 700 }}>Color &amp; Tier Package Variants</h3>
                <p style={{ fontSize: '12px', color: '#6b7280' }}>
                  Configure finish colors, tiers, pricing, and stock allocation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVariantsModal(false)}
                className="crop-modal-close"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="variants-table">
                <thead>
                  <tr>
                    <th>Finish / Color</th>
                    <th>Tier</th>
                    <th>Variant SKU</th>
                    <th>MRP (₹)</th>
                    <th>Sale (₹)</th>
                    <th>Stock</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {variants.map((v, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          type="text"
                          value={v.color}
                          placeholder="Ceramic White"
                          onChange={(e) => updateVariantField(idx, 'color', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={v.tier}
                          placeholder="Standard / Pro"
                          onChange={(e) => updateVariantField(idx, 'tier', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={v.sku}
                          placeholder="RB-7F4A-WHT"
                          onChange={(e) => updateVariantField(idx, 'sku', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={v.regularPrice}
                          onChange={(e) => updateVariantField(idx, 'regularPrice', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={v.salePrice}
                          onChange={(e) => updateVariantField(idx, 'salePrice', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={v.stock}
                          onChange={(e) => updateVariantField(idx, 'stock', e.target.value)}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => removeVariantRow(idx)}
                          className="cat-action-btn delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                onClick={addVariantRow}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ff5722',
                  fontSize: '12px',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Plus size={14} /> Add Variant Combination
              </button>

              <button
                type="button"
                onClick={() => setShowVariantsModal(false)}
                className="btn-add-category"
              >
                <Check size={14} /> Save Variants
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}