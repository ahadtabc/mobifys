// Category Form Page: create or edit product category details

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { FolderTree, Upload, Check, ArrowLeft, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import OrbitLoader from '@/components/common/OrbitLoader';
import { toastFirstFormError } from '@/utils/formValidation';
import '@/styles/adminForm.css';

// --- Helpers ---
const toSlug = (text = '') =>
  text
    .toLowerCase()
    .trim()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

export default function CategoryFormPage() {
  // --- State ---
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [removeImage, setRemoveImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [loadingData, setLoadingData] = useState(isEdit);
  const fileInputRef = useRef(null);
  const objectUrlRef = useRef('');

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
      slug: '',
      description: '',
      isListed: true,
      storefrontIndexing: true,
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const watchedName = useWatch({ control, name: 'name', defaultValue: '' });
  const watchedSlug = useWatch({ control, name: 'slug', defaultValue: '' });
  const watchedDesc = useWatch({ control, name: 'description', defaultValue: '' });
  const watchedIsListed = useWatch({ control, name: 'isListed', defaultValue: true });
  const watchedIndexing = useWatch({ control, name: 'storefrontIndexing', defaultValue: true });

  // --- Effects ---
  useEffect(() => {
    if (!isEdit && !slugTouched) {
      setValue('slug', toSlug(watchedName));
    }
  }, [watchedName, isEdit, slugTouched, setValue]);

  useEffect(() => {
    if (!isEdit) return;
    axiosInstance
      .get(`/admin/categories/${id}`)
      .then(({ data }) => {
        const cat = data.category;
        reset({
          name: cat.name || '',
          slug: cat.slug || '',
          description: cat.description || '',
          isListed: Boolean(cat.isListed),
          storefrontIndexing: cat.storefrontIndexing !== false,
        });
        setPreviewUrl(cat.image || '');
        setSlugTouched(true);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Failed to load category');
        navigate('/admin/categories');
      })
      .finally(() => setLoadingData(false));
  }, [id, isEdit, reset, navigate]);

  useEffect(
    () => () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = '';
      }
    },
    []
  );

  // --- Handlers ---
  const applySelectedFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image (SVG, PNG, JPG, WebP)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Category icon must be under 2 MB');
      return;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setImageFile(file);
    setPreviewUrl(nextUrl);
    setRemoveImage(false);
  };

  const handleFileChange = (e) => {
    applySelectedFile(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    applySelectedFile(e.dataTransfer.files?.[0]);
  };

  const handleRemoveImage = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
    setImageFile(null);
    setPreviewUrl('');
    setRemoveImage(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const onSubmit = async (values) => {
    try {
      const formData = new FormData();
      formData.append('name', values.name.trim());
      formData.append('slug', toSlug(values.slug || values.name));
      formData.append('description', values.description.trim());
      formData.append('isListed', String(Boolean(values.isListed)));
      formData.append('storefrontIndexing', String(Boolean(values.storefrontIndexing)));

      if (imageFile) {
        formData.append('image', imageFile);
      }
      if (removeImage) {
        formData.append('removeImage', 'true');
      }

      if (isEdit) {
        const { data } = await axiosInstance.put(`/admin/categories/${id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      } else {
        const { data } = await axiosInstance.post('/admin/categories', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      }

      navigate('/admin/categories');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save category');
    }
  };

  // --- Render ---
  if (loadingData) {
    return <div style={{ fontSize: '12px', color: '#6b7280' }}>Loading category...</div>;
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit, toastFirstFormError)}
      className="cat-form-page"
      noValidate
    >
      {/* Header */}
      <div className="cat-form-header">
        <div>
          <div className="cat-form-title-row">
            <h1>{isEdit ? 'Edit Category' : 'Add Category'}</h1>
            {isEdit && <span className="cat-ref-badge">REF: {id.slice(-6).toUpperCase()}</span>}
          </div>
          <p>Configure catalog taxonomy, URL slug, storefront indexing, and category icon.</p>
        </div>

        <Link to="/admin/categories" className="btn-back-users">
          <ArrowLeft size={14} /> Back to Categories
        </Link>
      </div>

      {/* Basic Information */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">01</span>
            <div>
              <h2>Basic Information</h2>
              <p className="cat-section-sub">Primary taxonomy identifiers and storefront routing</p>
            </div>
          </div>
        </div>

        <div className="cat-two-col">
          <div className="cat-field">
            <label htmlFor="cat-name">Category Name *</label>
            <input
              id="cat-name"
              type="text"
              maxLength={60}
              placeholder="e.g. Humanoids"
              className={`cat-input ${errors.name ? 'has-error' : ''}`}
              {...register('name', {
                required: 'Category name is required',
                minLength: { value: 2, message: 'Minimum 2 characters required' },
              })}
            />
            {errors.name ? (
              <p className="field-error-text">{errors.name.message}</p>
            ) : (
              <p className="cat-field-hint">
                Primary public title visible in storefront navigation and breadcrumbs.
              </p>
            )}
          </div>

          <div className="cat-field">
            <label htmlFor="cat-slug">URL Slug *</label>
            <input
              id="cat-slug"
              type="text"
              maxLength={60}
              placeholder="humanoids"
              className={`cat-input ${errors.slug ? 'has-error' : ''}`}
              {...register('slug', {
                required: 'URL slug is required',
                onChange: () => setSlugTouched(true),
              })}
            />
            {errors.slug ? (
              <p className="field-error-text">{errors.slug.message}</p>
            ) : (
              <p className="cat-field-hint">
                Target route: <strong>/category/{toSlug(watchedSlug) || 'slug'}</strong>
              </p>
            )}
          </div>
        </div>

        <div className="cat-two-col">
          <div className="cat-toggle-card">
            <div>
              <strong>Category Status ({watchedIsListed ? 'Active' : 'Inactive'})</strong>
              <span>Enable catalog visibility for associated products.</span>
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
              <strong>Storefront Indexing ({watchedIndexing ? 'Indexed' : 'Hidden'})</strong>
              <span>Show in header menus, taxonomy tree, and quick search.</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={watchedIndexing}
              onClick={() => setValue('storefrontIndexing', !watchedIndexing)}
              className={`switch-toggle ${watchedIndexing ? 'is-on' : ''}`}
            >
              <span className="switch-thumb" />
            </button>
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">02</span>
            <div>
              <h2>Storefront Description & Metadata</h2>
              <p className="cat-section-sub">SEO copy, meta descriptors, and category summary</p>
            </div>
          </div>
          <span className="cat-field-hint">{watchedDesc.length} / 240 chars</span>
        </div>

        <div className="cat-field">
          <textarea
            rows={3}
            maxLength={240}
            placeholder="Describe the robotics hardware products in this category..."
            className={`cat-textarea ${errors.description ? 'has-error' : ''}`}
            {...register('description', {
              maxLength: { value: 240, message: 'Maximum 240 characters allowed' },
            })}
          />
          {errors.description && <p className="field-error-text">{errors.description.message}</p>}
        </div>
      </div>

      {/* Media & Icon */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">03</span>
            <div>
              <h2>Category Media & Icon</h2>
              <p className="cat-section-sub">Vector SVG badges or high-res PNG/WebP category icon</p>
            </div>
          </div>
        </div>

        <div className="cat-media-grid">
          <div className="cat-media-preview-box">
            <div className="cat-media-thumb">
              {previewUrl ? <img src={previewUrl} alt="Preview" /> : <FolderTree size={24} />}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {imageFile ? imageFile.name : previewUrl ? 'Current Category Icon' : 'Default Icon'}
              </div>
              <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '2px' }}>
                SVG, PNG, or WebP • Max 2 MB
              </div>
              {previewUrl && (
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="cat-remove-icon-btn"
                >
                  <Trash2 size={12} /> Remove Icon
                </button>
              )}
            </div>
          </div>

          <label
            className={`cat-upload-dropzone ${isDragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <Upload size={20} color="#ff5722" />
            <span>
              Drag & drop category icon, or <strong style={{ color: '#ff5722' }}>Browse files</strong>
            </span>
            <span style={{ fontSize: '11px', color: '#9ca3af' }}>
              Supports SVG, WebP, or PNG transparent renders (512×512 recommended)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      </div>

      {/* Footer */}
      <div className="cat-form-footer">
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          All category taxonomy and storefront routes validate against master catalog rules.
        </span>
        <div className="cat-form-footer-actions">
          <Link to="/admin/categories" className="btn-secondary-outline">
            Cancel
          </Link>
          <button type="submit" disabled={isSubmitting} className="btn-add-category">
            {isSubmitting ? (
              <OrbitLoader inline size="xs" tone="light" label="Saving..." />
            ) : (
              <>
                <Check size={15} />
                {isEdit ? 'Save Category' : 'Create Category'}
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}