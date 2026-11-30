import mongoose from 'mongoose';
import crypto from 'crypto';

const productVariantSchema = new mongoose.Schema(
  {
    color: { type: String, trim: true, default: '' },
    tier: { type: String, trim: true, default: '' },
    sku: { type: String, trim: true, uppercase: true, default: '' },
    regularPrice: { type: Number, min: 0, default: 0 },
    salePrice: { type: Number, min: 0, default: 0 },
    stock: { type: Number, min: 0, default: 0 },
    isFeatured: { type: Boolean, default: false },
  },
  { _id: true }
);

const reviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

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
    variants: {
      type: [productVariantSchema],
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
  { timestamps: true }
);

productSchema.index({ isDeleted: 1, isListed: 1, createdAt: -1 });
productSchema.index({ isDeleted: 1, category: 1, salePrice: 1 });
productSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

productSchema.pre('validate', function () {
  if (!this.sku) {
    this.sku = 'MB-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  }
  if (this.regularPrice > 0 && this.salePrice >= 0) {
    const diff = Math.max(0, this.regularPrice - this.salePrice);
    this.discountPercentage = Math.round((diff / this.regularPrice) * 100);
  }
});

const Product = mongoose.model('Product', productSchema);
export default Product;