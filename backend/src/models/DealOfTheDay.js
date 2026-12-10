// DealOfTheDay Model: time-limited storefront deals and countdown pricing

import mongoose from 'mongoose';

// --- Schema ---
const dealOfTheDaySchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product is required'],
      index: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Variant',
      default: null,
    },
    variantColor: {
      type: String,
      trim: true,
      default: '',
    },
    variantTier: {
      type: String,
      trim: true,
      default: '',
    },
    variantHex: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    badgeText: {
      type: String,
      trim: true,
      maxlength: [40, 'Badge text cannot exceed 40 characters'],
      default: 'Deal of the Day',
    },
    headline: {
      type: String,
      trim: true,
      maxlength: [120, 'Headline cannot exceed 120 characters'],
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [280, 'Description cannot exceed 280 characters'],
      default: '',
    },
    dealPrice: {
      type: Number,
      required: [true, 'Deal price is required'],
      min: [1, 'Deal price must be at least 1'],
    },
    discountPercentage: {
      type: Number,
      min: [0, 'Discount cannot be negative'],
      max: [95, 'Discount cannot exceed 95%'],
      default: 0,
    },
    ctaText: {
      type: String,
      trim: true,
      maxlength: [40, 'CTA text cannot exceed 40 characters'],
      default: 'Grab Deal Now',
    },
    startsAt: {
      type: Date,
      default: Date.now,
    },
    endsAt: {
      type: Date,
      required: [true, 'Countdown end time is required'],
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

// --- Indexes ---
dealOfTheDaySchema.index({ isActive: 1, endsAt: 1, sortOrder: 1 });

export default mongoose.model('DealOfTheDay', dealOfTheDaySchema);
