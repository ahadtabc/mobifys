// Product Model: catalog items, pricing, galleries, and reviews

import mongoose from 'mongoose';
import crypto from 'crypto';
import { computeDiscountPercentage } from './Variant.js';

// --- Sub-Schemas ---
const colorImageGroupSchema = new mongoose.Schema(
  {
    color: { type: String, trim: true, required: true },
    hex: { type: String, trim: true, default: '' },
    images: { type: [String], default: [] },
  },
  { _id: false }
);

const tierDescriptionSchema = new mongoose.Schema(
  {
    tier: { type: String, trim: true, required: true },
    description: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, default: '' },
    images: { type: [String], default: [] },
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
    isDeletedUser: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// --- Schema ---
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    tierDescriptions: {
      type: [tierDescriptionSchema],
      default: [],
    },
    highlights: {
      type: [String],
      default: [],
    },
    regularPrice: {
      type: Number,
      required: [true, 'MRP / Regular price is required'],
      min: [1, 'Regular price must be greater than 0'],
    },
    salePrice: {
      type: Number,
      required: [true, 'Sale price is required'],
      min: [1, 'Sale price must be greater than 0'],
    },
    discountPercentage: {
      type: Number,
      default: 0,
    },
    stock: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    maxOrderQuantity: {
      type: Number,
      min: 1,
      default: 5,
    },
    images: {
      type: [String],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 3,
        message: 'At least 3 product images are required',
      },
    },
    colorImages: {
      type: [colorImageGroupSchema],
      default: [],
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isListed: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    ratingsAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingsCount: {
      type: Number,
      default: 0,
    },
    reviews: {
      type: [reviewSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// --- Virtuals ---
productSchema.virtual('variants', {
  ref: 'Variant',
  localField: '_id',
  foreignField: 'product',
  match: { isDeleted: false },
});

// --- Indexes ---
productSchema.index({ isDeleted: 1, isListed: 1, createdAt: -1 });
productSchema.index({ isDeleted: 1, isListed: 1, isFeatured: -1, createdAt: -1 });
productSchema.index({ isDeleted: 1, isListed: 1, category: 1, isFeatured: -1, createdAt: -1 });
productSchema.index({ isDeleted: 1, isListed: 1, salePrice: 1, createdAt: -1 });
productSchema.index({ isDeleted: 1, isListed: 1, brand: 1 });
productSchema.index({ isDeleted: 1, isListed: 1, name: 1 });
productSchema.index({ isDeleted: 1, category: 1, salePrice: 1 });
productSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

// --- Middleware ---
productSchema.pre('validate', function () {
  if (!this.sku) {
    this.sku = 'MB-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  this.discountPercentage = computeDiscountPercentage(this.regularPrice, this.salePrice);
});

const Product = mongoose.model('Product', productSchema);
export default Product;