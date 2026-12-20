// Category Model: product categories, slugs, and visibility flags

import mongoose from 'mongoose';

// --- Schema ---
const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'Category slug is required'],
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      type: String,
      default: '',
    },
    isListed: {
      type: Boolean,
      default: true,
    },
    isBlocked: {
      type: Boolean,
      default: false,
      index: true,
    },
    storefrontIndexing: {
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
categorySchema.index({ isDeleted: 1, createdAt: -1 });
categorySchema.index({ isDeleted: 1, isListed: 1, isBlocked: 1, storefrontIndexing: 1, createdAt: 1 });
categorySchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

const Category = mongoose.model('Category', categorySchema);
export default Category;