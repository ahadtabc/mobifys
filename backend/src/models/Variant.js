// Variant Model: product color/tier variations and SKU helpers

import mongoose from 'mongoose';

// --- Helpers ---
export const toSkuToken = (value = '') => {
  const words = String(value)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 3);
  return words
    .slice(0, 2)
    .map((word) => word.slice(0, 2))
    .join('');
};

export const computeDiscountPercentage = (regularPrice = 0, salePrice = 0) => {
  if (regularPrice > 0 && salePrice >= 0) {
    const diff = Math.max(0, regularPrice - salePrice);
    return Math.round((diff / regularPrice) * 100);
  }
  return 0;
};

// --- Schema ---
const variantSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Parent product is required'],
      index: true,
    },
    color: {
      type: String,
      trim: true,
      default: '',
    },
    hex: {
      type: String,
      trim: true,
      default: '',
    },
    tier: {
      type: String,
      trim: true,
      default: '',
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    regularPrice: {
      type: Number,
      min: 0,
      default: 0,
    },
    salePrice: {
      type: Number,
      min: 0,
      default: 0,
    },
    discountPercentage: {
      type: Number,
      default: 0,
    },
    stock: {
      type: Number,
      min: 0,
      default: 0,
    },
    maxOrderQuantity: {
      type: Number,
      min: 1,
      default: 5,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

// --- Indexes ---
variantSchema.index({ product: 1, isDeleted: 1 });
variantSchema.index({ product: 1, color: 1, tier: 1 });
variantSchema.index({ tier: 1, isDeleted: 1, isActive: 1 });
variantSchema.index({ sku: 1 });

// --- Middleware ---
variantSchema.pre('validate', function () {
  this.discountPercentage = computeDiscountPercentage(this.regularPrice, this.salePrice);
});

const Variant = mongoose.model('Variant', variantSchema);
export default Variant;
