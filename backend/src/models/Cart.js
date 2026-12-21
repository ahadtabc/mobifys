// Cart Model: user shopping cart and item sub-schema

import mongoose from 'mongoose';

// --- Cart Item Schema ---
const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Variant',
      default: null,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      default: 1,
    },
    selectedColor: {
      type: String,
      trim: true,
      default: '',
    },
    selectedTier: {
      type: String,
      trim: true,
      default: '',
    },
    isSelected: {
      type: Boolean,
      default: true,
    },
  },
  { _id: true }
);

// --- Cart Schema ---
const cartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Cart = mongoose.model('Cart', cartSchema);
export default Cart;