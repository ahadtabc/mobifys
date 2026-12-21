// Brand Form Page: create or edit product brand details

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { Award, Upload, Check, ArrowLeft, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import StatusSegmentedToggle from '@/components/common/StatusSegmentedToggle';
import useAdminBreadcrumb from '@/components/admin/layout/useAdminBreadcrumb';
import { toastFirstFormError } from '@/utils/formValidation';
import '@/styles/adminForm.css';

// --- Helpers ---
const NO_SPECIAL_CHARS_REGEX = /^[A-Za-z0-9\s]+$/;

const toSlug = (text = '') =>
  text
    .toLowerCase()
    .trim()
    .replace(/^\/+/, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

export default function BrandFormPage() {
  // --- State ---
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [logoFile, setLogoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [removeLogo, setRemoveLogo] = useState(false);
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
      country: '',
      website: '',
      description: '',
      isListed: true,
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const watchedName = useWatch({ control, name: 'name', defaultValue: '' });

  useAdminBreadcrumb(isEdit ? watchedName || 'Edit Brand' : 'New Brand');
  const watchedSlug = useWatch({ control, name: 'slug', defaultValue: '' });
  const watchedDesc = useWatch({ control, name: 'description', defaultValue: '' });
  const watchedIsListed = useWatch({ control, name: 'isListed', defaultValue: true });

  // --- Effects ---
  useEffect(() => {
    if (!isEdit && !slugTouched) {
      setValue('slug', toSlug(watchedName));
    }
  }, [watchedName, isEdit, slugTouched, setValue]);

  useEffect(() => {
    if (!isEdit) return;
    axiosInstance
      .get(`/admin/brands/${id}`)
      .then(({ data }) => {
        const brand = data.brand;
        reset({
          name: brand.name || '',
          slug: brand.slug || '',
          country: brand.country || '',
          website: brand.website || '',
          description: brand.description || '',
          isListed: Boolean(brand.isListed),
        });
        setPreviewUrl(brand.logo || '');
        setSlugTouched(true);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Failed to load brand');
        navigate('/admin/brands');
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
      toast.error('Brand logo must be under 2 MB');
      return;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setLogoFile(file);
    setPreviewUrl(nextUrl);
    setRemoveLogo(false);
  };

  const handleFileChange = (e) => {
    applySelectedFile(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    applySelectedFile(e.dataTransfer.files?.[0]);
  };

  const handleRemoveLogo = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
    setLogoFile(null);
    setPreviewUrl('');
    setRemoveLogo(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const onSubmit = async (values) => {
    try {
      const formData = new FormData();
      formData.append('name', values.name.trim().replace(/\s+/g, ' '));
      formData.append('slug', toSlug(values.slug || values.name));
      formData.append('country', values.country.trim());
      formData.append('website', values.website.trim());
      formData.append('description', values.description.trim());
      formData.append('isListed', String(Boolean(values.isListed)));

      if (logoFile) {
        formData.append('logo', logoFile);
      }
      if (removeLogo) {
        formData.append('removeLogo', 'true');
      }

      if (isEdit) {
        const { data } = await axiosInstance.put(`/admin/brands/${id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      } else {
        const { data } = await axiosInstance.post('/admin/brands', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success(data.message);
      }

      window.dispatchEvent(new Event('brands-updated'));
      navigate('/admin/brands');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save brand');
    }
  };

  // --- Render ---
  if (loadingData) {
    return <TimelessLoader section label="Loading brand..." />;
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
            <h1>{isEdit ? 'Edit Brand' : 'Add Brand'}</h1>
            {isEdit && <span className="cat-ref-badge">REF: {id.slice(-6).toUpperCase()}</span>}
          </div>
          <p>Configure brand identity, URL slug, origin details, and brand logo.</p>
        </div>

        <Link to="/admin/brands" className="btn-back-users">
          <ArrowLeft size={14} /> Back to Brands
        </Link>
      </div>

      {/* Basic Information */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">01</span>
            <div>
              <h2>Basic Information</h2>
              <p className="cat-section-sub">Primary brand identifiers and availability</p>
            </div>
          </div>
        </div>

        <div className="cat-two-col">
          <div className="cat-field">
            <label htmlFor="brand-name">Brand Name *</label>
            <input
              id="brand-name"
              type="text"
              maxLength={60}
              placeholder="Enter brand name"
              className={`cat-input ${errors.name ? 'has-error' : ''}`}
              {...register('name', {
                validate: (value) => {
                  const clean = String(value || '').trim().replace(/\s+/g, ' ');
                  if (!clean) return 'Brand name is required';
                  if (clean.length < 2) return 'Minimum 2 characters required';
                  if (clean.length > 60) return 'Maximum 60 characters allowed';
                  if (!NO_SPECIAL_CHARS_REGEX.test(clean)) {
                    return 'Brand name cannot contain special characters';
                  }
                  return true;
                },
              })}
            />
            {errors.name ? (
              <p className="field-error-text">{errors.name.message}</p>
            ) : (
              <p className="cat-field-hint">
                Displayed in product forms and catalog brand filters.
              </p>
            )}
          </div>

          <div className="cat-field">
            <label htmlFor="brand-slug">URL Slug *</label>
            <input
              id="brand-slug"
              type="text"
              maxLength={60}
              placeholder="Enter URL slug"
              className={`cat-input ${errors.slug ? 'has-error' : ''}`}
              {...register('slug', {
                validate: (value) => {
                  const clean = toSlug(value || watchedName);
                  if (!clean) return 'URL slug is required';
                  return true;
                },
                onChange: () => setSlugTouched(true),
              })}
            />
            {errors.slug ? (
              <p className="field-error-text">{errors.slug.message}</p>
            ) : (
              <p className="cat-field-hint">
                Brand identifier: <strong>/{toSlug(watchedSlug) || 'slug'}</strong>
              </p>
            )}
          </div>
        </div>

        <div className="cat-two-col">
          <div className="cat-field">
            <label htmlFor="brand-country">Country / Origin</label>
            <input
              id="brand-country"
              type="text"
              maxLength={60}
              placeholder="e.g. India, USA, South Korea"
              className={`cat-input ${errors.country ? 'has-error' : ''}`}
              {...register('country', {
                maxLength: { value: 60, message: 'Maximum 60 characters allowed' },
              })}
            />
            {errors.country && <p className="field-error-text">{errors.country.message}</p>}
          </div>

          <div className="cat-field">
            <label htmlFor="brand-website">Official Website</label>
            <input
              id="brand-website"
              type="url"
              maxLength={160}
              placeholder="https://example.com"
              className={`cat-input ${errors.website ? 'has-error' : ''}`}
              {...register('website', {
                maxLength: { value: 160, message: 'Maximum 160 characters allowed' },
              })}
            />
            {errors.website && <p className="field-error-text">{errors.website.message}</p>}
          </div>
        </div>

        <div className="cat-toggle-card">
          <div>
            <strong>Brand Status</strong>
            <span>Enable brand in active product dropdowns and brand directory.</span>
          </div>
          <StatusSegmentedToggle
            isOn={watchedIsListed}
            onLabel="Active"
            offLabel="Inactive"
            onToggle={() => setValue('isListed', !watchedIsListed)}
            ariaLabel="Brand status"
          />
        </div>
      </div>

      {/* Description */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">02</span>
            <div>
              <h2>Brand Description</h2>
              <p className="cat-section-sub">Brief overview and catalog summary for this brand</p>
            </div>
          </div>
          <span className="cat-field-hint">{watchedDesc.length} / 240 chars</span>
        </div>

        <div className="cat-field">
          <textarea
            rows={3}
            maxLength={240}
            placeholder="Enter brand description"
            className={`cat-textarea ${errors.description ? 'has-error' : ''}`}
            {...register('description', {
              maxLength: { value: 240, message: 'Maximum 240 characters allowed' },
            })}
          />
          {errors.description && <p className="field-error-text">{errors.description.message}</p>}
        </div>
      </div>

      {/* Media & Logo */}
      <div className="cat-section-card">
        <div className="cat-section-head">
          <div className="cat-section-title-group">
            <span className="cat-step-num">03</span>
            <div>
              <h2>Brand Logo</h2>
              <p className="cat-section-sub">Vector SVG or high-res PNG/WebP brand mark</p>
            </div>
          </div>
        </div>

        <div className="cat-media-grid">
          <div className="cat-media-preview-box">
            <div className="cat-media-thumb">
              {previewUrl ? <img src={previewUrl} alt="Brand logo preview" /> : <Award size={24} />}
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
                {logoFile ? logoFile.name : previewUrl ? 'Current Brand Logo' : 'Default Icon'}
              </div>
              <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '2px' }}>
                SVG, PNG, or WebP • Max 2 MB
              </div>
              {previewUrl && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="cat-remove-icon-btn"
                >
                  <Trash2 size={12} /> Remove Logo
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
              Drag & drop brand logo, or <strong style={{ color: '#ff5722' }}>Browse files</strong>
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
          Renaming an active brand automatically updates linked catalog products.
        </span>
        <div className="cat-form-footer-actions">
          <Link to="/admin/brands" className="btn-secondary-outline">
            Cancel
          </Link>
          <button type="submit" disabled={isSubmitting} className="btn-add-category">
            {isSubmitting ? (
              <TimelessLoader inline size="xs" tone="light" label="Saving..." />
            ) : (
              <>
                <Check size={15} />
                {isEdit ? 'Save Brand' : 'Create Brand'}
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
