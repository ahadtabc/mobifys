// Redux Slice: Authentication State (`authSlice`)

import { createSlice } from '@reduxjs/toolkit';

// --- Initial State ---
const initialState = {
  user: null,
  admin: null,
  loading: false,
  initialized: false,
};

// --- Slice & Reducers ---
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAdmin: (state, action) => {
      state.admin = action.payload;
    },
    logoutAdminState: (state) => {
      state.admin = null;
    },
    setUser: (state, action) => {
      state.user = action.payload;
    },
    logoutUserState: (state) => {
      state.user = null;
    },
    setAuthInitialized: (state) => {
      state.initialized = true;
    },
  },
});

// --- Exports ---
export const {
  setAdmin,
  logoutAdminState,
  setUser,
  logoutUserState,
  setAuthInitialized,
} = authSlice.actions;
export default authSlice.reducer;
