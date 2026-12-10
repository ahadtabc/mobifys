
// Redux Slice: Shopping Cart State (`cartSlice`)

import { createSlice } from '@reduxjs/toolkit';

// --- Initial State ---
const initialState = {
  items: [],
  totalItems: 0,
  subtotalMrp: 0,
  subtotalSale: 0,
  totalDiscount: 0,
  hasUnavailableItems: false,
  canCheckout: false,
  loaded: false,
};

// --- Slice & Reducers ---
const cartSlice = createSlice({
  name: 'cart',
  initialState,

  reducers: {
    setCartData: (state, action) => {
      const payload = action.payload || {};

      state.items = payload.items || [];

      // Calculate total quantity from cart items
      state.totalItems = state.items.reduce(
        (total, item) => total + (Number(item.quantity) || 1),
        0
      );

      // Cart price details
      state.subtotalMrp = payload.subtotalMrp || 0;
      state.subtotalSale = payload.subtotalSale || 0;
      state.totalDiscount = payload.totalDiscount || 0;

      // Cart availability
      state.hasUnavailableItems = Boolean(
        payload.hasUnavailableItems
      );

      state.canCheckout = Boolean(payload.canCheckout);

      // Mark cart as loaded
      state.loaded = true;
    },

    clearCartState: () => initialState,
  },
});

// --- Exports ---
export const { setCartData, clearCartState } = cartSlice.actions;

export default cartSlice.reducer;
