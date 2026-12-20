// Section 01: Basic Product Information (Name, SKU, Brand, Category, Visibility)

import { useEffect, useState } from 'react';
import { Controller } from 'react-hook-form';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import MobifysSelect from '@/components/common/MobifysSelect';
import StatusSegmentedToggle from '@/components/common/StatusSegmentedToggle';
import { SKU_REGEX, hasNoSpecialChars } from './productFormHelpers';

export default function BasicInfoSection({
  register,
  control,
  errors,
  categories,
  watchedIsListed,
  watchedIsFeatured,
  setValue,
}) {
  const [brandSuggestions, setBrandSuggestions] = useState([]);

  useEffect(() => {
    let active = true;
    axiosInstance
      .get('/admin/brands', { params: { status: 'active', limit: 100 } })
      .then(({ data }) => {
        if (active && Array.isArray(data?.brands)) {
          setBrandSuggestions(data.brands.map((b) => b.name).filter(Boolean));
        }
      })
      .catch(() => {
        if (active) toast.error('Failed to load brand suggestions');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="cat-section-card">
      <div className="cat-section-head">
        <div className="cat-section-title-group">
          <span className="cat-step-num">01</span>
          <div>
            <h2>Basic Information</h2>
            <p className="cat-section-sub">Primary product name, SKU, category, and visibility</p>
          </div>
        </div>
      </div>

      <div className="cat-two-col">
        <div className="cat-field">
          <label htmlFor="prod-name">Product Name *</label>
          <input
            id="prod-name"
            type="text"
            placeholder="Enter product name"
            className={`cat-input ${errors.name ? 'has-error' : ''}`}
            {...register('name', {
              validate: (value) => {
                const clean = String(value || '').trim().replace(/\s+/g, ' ');
                if (!clean) return 'Product name is required';
                if (clean.length < 2) return 'Product name must be at least 2 characters';
                if (clean.length > 120) return 'Product name must not exceed 120 characters';
                if (!hasNoSpecialChars(clean)) {
                  return 'Product name cannot contain special characters';
                }
                return true;
              },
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
              placeholder="Enter SKU or model code (optional)"
              className={`cat-input ${errors.sku ? 'has-error' : ''}`}
              {...register('sku', {
                validate: (value) => {
                  const clean = String(value || '').trim();
                  if (!clean) return true;
                  if (clean.length > 40) return 'SKU must not exceed 40 characters';
                  if (!SKU_REGEX.test(clean)) {
                    return 'SKU can only contain letters, numbers, and hyphens';
                  }
                  return true;
                },
              })}
            />
            {errors.sku && <p className="field-error-text">{errors.sku.message}</p>}
          </div>

          <div className="cat-field">
            <label htmlFor="prod-brand">Brand</label>
            <input
              id="prod-brand"
              type="text"
              list="mobifys-brand-suggestions"
              placeholder="Enter or select brand name"
              className={`cat-input ${errors.brand ? 'has-error' : ''}`}
              {...register('brand', {
                validate: (value) => {
                  const clean = String(value || '').trim().replace(/\s+/g, ' ');
                  if (!clean) return true;
                  if (clean.length < 2) return 'Brand must be at least 2 characters';
                  if (clean.length > 60) return 'Brand must not exceed 60 characters';
                  if (!hasNoSpecialChars(clean)) {
                    return 'Brand cannot contain special characters';
                  }
                  return true;
                },
              })}
            />
            <datalist id="mobifys-brand-suggestions">
              {brandSuggestions.map((brandName) => (
                <option key={brandName} value={brandName} />
              ))}
            </datalist>
            {errors.brand && <p className="field-error-text">{errors.brand.message}</p>}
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
            <strong>Status</strong>
            <span>Visible to storefront buyers</span>
          </div>
          <StatusSegmentedToggle
            isOn={watchedIsListed}
            onLabel="Active"
            offLabel="Inactive"
            onToggle={() => setValue('isListed', !watchedIsListed)}
            ariaLabel="Product status"
          />
        </div>

        <div className="cat-toggle-card">
          <div>
            <strong>Featured Product</strong>
            <span>Promote on homepage showcase</span>
          </div>
          <StatusSegmentedToggle
            isOn={watchedIsFeatured}
            onLabel="Featured"
            offLabel="Not Featured"
            onToggle={() => setValue('isFeatured', !watchedIsFeatured)}
            ariaLabel="Featured product"
          />
        </div>
      </div>
    </div>
  );
}
