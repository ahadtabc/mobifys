// Route Configuration — User Storefront & Account Routes

import { createElement, lazy } from 'react';
import { Navigate } from 'react-router-dom';
import UserLayout from '@/components/user/layout/UserLayout';
import HomePage from '@/pages/user/catalog/HomePage';
import ServerErrorPage from '@/pages/shared/ServerErrorPage';
import { GuestUserRoute, ProtectedUserRoute } from './RouteGuards';

// --- Lazy-Loaded Shared Pages ---
const PrivacyPolicyPage = lazy(
  () => import('@/pages/shared/PrivacyPolicyPage')
);
const TermsPage = lazy(() => import('@/pages/shared/TermsPage'));
const NotFoundPage = lazy(() => import('@/pages/shared/NotFoundPage'));

// --- Storefront & Account Route Configuration ---
export const userRouteConfig = {
  // Pathless layout route under the root shell (data-router migration).
  Component: UserLayout,
  children: [
    { index: true, Component: HomePage },

    // User Authentication (Guest-only)
    {
      Component: GuestUserRoute,
      children: [
        { path: 'login', Component: lazy(() => import('@/pages/user/auth/LoginPage')) },
        { path: 'signup', Component: lazy(() => import('@/pages/user/auth/SignupPage')) },
        {
          path: 'verify-otp',
          Component: lazy(() => import('@/pages/user/auth/VerifyEmailOtpPage')),
        },
        {
          path: 'forgot-password',
          Component: lazy(() => import('@/pages/user/auth/ForgotPasswordPage')),
        },
        {
          path: 'forgot-password/verify-otp',
          Component: lazy(() => import('@/pages/user/auth/VerifyResetOtpPage')),
        },
        {
          path: 'reset-password',
          Component: lazy(() => import('@/pages/user/auth/ResetPasswordPage')),
        },
      ],
    },

    // Public Pages
    { path: 'contact', Component: lazy(() => import('@/pages/user/info/ContactPage')) },
    { path: 'support', element: createElement(Navigate, { to: '/contact', replace: true }) },
    { path: 'about', Component: lazy(() => import('@/pages/user/info/AboutPage')) },
    {
      path: 'privacy-policy',
      element: createElement(PrivacyPolicyPage, { audience: 'user' }),
    },
    {
      path: 'terms',
      element: createElement(TermsPage, { audience: 'user' }),
    },

    // Public Product Routes
    {
      path: 'products',
      Component: lazy(() => import('@/pages/user/catalog/ProductListingPage')),
    },
    {
      path: 'products/:idOrSlug',
      Component: lazy(() => import('@/pages/user/catalog/ProductDetailsPage')),
    },

    // Protected User Routes
    {
      Component: ProtectedUserRoute,
      children: [
        {
          path: 'profile',
          Component: lazy(() => import('@/components/user/layout/UserAccountLayout')),
          children: [
            {
              index: true,
              Component: lazy(() => import('@/pages/user/account/ProfilePage')),
            },
            {
              path: 'security',
              Component: lazy(
                () => import('@/pages/user/account/AccountSecurityPage')
              ),
            },
            {
              path: 'wallet',
              Component: lazy(() => import('@/pages/user/account/WalletPage')),
            },
            {
              path: 'referral',
              Component: lazy(
                () => import('@/pages/user/account/ReferAndEarnPage')
              ),
            },
            {
              path: 'edit',
              element: createElement(Navigate, { to: '/profile', replace: true }),
            },
                        {
              path: 'orders',
              Component: lazy(() => import('@/pages/user/account/OrderPage')),
            },
            {
              path: 'orders/:id',
              Component: lazy(() => import('@/pages/user/account/OrderDetailsPage')),
            },
            {
              path: 'wishlist',
              Component: lazy(() => import('@/pages/user/account/WishlistPage')),
            },
            {
              path: 'addresses',
              Component: lazy(
                () => import('@/pages/user/account/addresses/ManageAddressesPage')
              ),
            },
            {
              path: 'addresses/new',
              Component: lazy(
                () => import('@/pages/user/account/addresses/AddressFormPage')
              ),
            },
            {
              path: 'addresses/edit/:id',
              Component: lazy(
                () => import('@/pages/user/account/addresses/AddressFormPage')
              ),
            },
          ],
        },
        {
          path: 'cart',
          Component: lazy(() => import('@/pages/user/cart/CartPage')),
        },
        {
          path: 'checkout',
          Component: lazy(() => import('@/pages/user/cart/CheckoutPage')),
        },
         {
          path: 'payment-failed/:id',
          Component: lazy(() => import('@/pages/user/cart/PaymentFailedPage')),
        },
        {
          path: 'order-success/:id',
          Component: lazy(() => import('@/pages/user/cart/OrderSuccessPage')),
        },
        {
          path: 'products/:id/rate',
          Component: lazy(() => import('@/pages/user/catalog/RateProductPage')),
        },
      ],
    },

    // 500 Internal Server Error Page
    { path: '/500', Component: ServerErrorPage },

    // 404 Page for Unmatched URLs
    { path: '*', Component: NotFoundPage },
  ],
};
