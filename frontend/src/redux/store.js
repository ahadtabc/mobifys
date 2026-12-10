// Redux Store Configuration — Creates and exports the single global Redux store for the...

import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import cartReducer from './slices/cartSlice';

// --- Store Configuration ---
export const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
    
  },
});