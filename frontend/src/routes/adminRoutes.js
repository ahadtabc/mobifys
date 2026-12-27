// Route Configuration — Admin Routes — Defines all URL paths for the admin panel, including...

import { createElement, lazy } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AdminLegalShell,
  GuestAdminRoute,
  ProtectedAdminRoute,
} from './RouteGuards';

// --- Lazy-Loaded Shared Pages ---
const PrivacyPolicyPage = lazy(
  () => import('@/pages/shared/PrivacyPolicyPage')
);
const TermsPage = lazy(() => import('@/pages/shared/TermsPage'));
const NotFoundPage = lazy(() => import('@/pages/shared/NotFoundPage'));

// --- Admin Route Configuration ---
export const adminRouteConfig = [
  // Admin Authentication (Guest-only)
  {
    Component: GuestAdminRoute,
    children: [
      {
        path: '/admin/login',
        Component: lazy(() => import('@/pages/admin/auth/AdminLoginPage')),
      },
      {
        path: '/admin/forgot-password',
        Component: lazy(
          () => import('@/pages/admin/auth/AdminForgotPasswordPage')
        ),
      },
    ],
  },

  // Admin Legal Routes
  {
    Component: AdminLegalShell,
    children: [
      {
        path: '/admin/privacy-policy',
        element: createElement(PrivacyPolicyPage, { audience: 'admin' }),
      },
      {
        path: '/admin/terms',
        element: createElement(TermsPage, { audience: 'admin' }),
      },
    ],
  },

  // Protected Admin Console Routes
  {
    Component: ProtectedAdminRoute,
    children: [
      {
        path: '/admin',
        Component: lazy(() => import('@/components/admin/layout/AdminLayout')),
        children: [
          {
            index: true,
            element: createElement(Navigate, { to: 'dashboard', replace: true }),
          },
          {
            path: 'dashboard',
            element: createElement('div', null, 'Dashboard Overview'),
          },
          {
            path: 'referrals',
            element: createElement('div', null, 'Referrals Overview'),
          },
                    {
            path: 'reports',
            Component: lazy(() => import('@/pages/admin/reports/ReportsPage')),
          },
                    {
            path: 'offers',
            Component: lazy(() => import('@/pages/admin/offers/OffersPage')),
          },
          // User Management
          {
            path: 'users',
            Component: lazy(() => import('@/pages/admin/users/UsersListPage')),
          },
          {
            path: 'users/:id',
            Component: lazy(() => import('@/pages/admin/users/UserDetailsPage')),
          },
          {
            path: 'customers',
            element: createElement(Navigate, {
              to: '/admin/users',
              replace: true,
            }),
          },
          {
            path: 'customers/:id',
            Component: lazy(() => import('@/pages/admin/users/UserDetailsPage')),
          },

          // Admin Profile
          {
            path: 'profile',
            Component: lazy(
              () => import('@/pages/admin/profile/AdminProfilePage')
            ),
          },

          // Category Management
          {
            path: 'categories',
            Component: lazy(
              () => import('@/pages/admin/categories/CategoriesListPage')
            ),
          },
          {
            path: 'categories/new',
            Component: lazy(
              () => import('@/pages/admin/categories/CategoryFormPage')
            ),
          },
          {
            path: 'categories/edit/:id',
            Component: lazy(
              () => import('@/pages/admin/categories/CategoryFormPage')
            ),
          },
          {
            path: 'categories/:id',
            Component: lazy(
              () => import('@/pages/admin/categories/CategoryDetailsPage')
            ),
          },

          // Brand Management
          {
            path: 'brands',
            Component: lazy(
              () => import('@/pages/admin/brands/BrandsListPage')
            ),
          },
          {
            path: 'brands/new',
            Component: lazy(
              () => import('@/pages/admin/brands/BrandFormPage')
            ),
          },
          {
            path: 'brands/edit/:id',
            Component: lazy(
              () => import('@/pages/admin/brands/BrandFormPage')
            ),
          },
          {
            path: 'brands/:id',
            Component: lazy(
              () => import('@/pages/admin/brands/BrandDetailsPage')
            ),
          },

          // Product Management
          {
            path: 'products',
            Component: lazy(
              () => import('@/pages/admin/products/ProductsListPage')
            ),
          },
          {
            path: 'products/new',
            Component: lazy(
              () => import('@/pages/admin/products/ProductFormPage')
            ),
          },
          {
            path: 'products/edit/:id',
            Component: lazy(
              () => import('@/pages/admin/products/ProductFormPage')
            ),
          },

          // Coupon Management
          {
            path: 'coupons',
            Component: lazy(() => import('@/pages/admin/coupons/CouponsPage')),
          },

          // Product Reviews
          {
            path: 'reviews',
            Component: lazy(() => import('@/pages/admin/reviews/ReviewsPage')),
          },

          // Inventory Management
          {
            path: 'inventory',
            Component: lazy(
              () => import('@/pages/admin/inventory/InventoryPage')
            ),
          },

          // Order Management
          {
            path: 'orders',
            Component: lazy(
              () => import('@/pages/admin/orders/OrdersListPage')
            ),
          },
          {
            path: 'orders/:id',
            Component: lazy(
              () => import('@/pages/admin/orders/OrderDetailsPage')
            ),
          },

          // Return Management
          {
            path: 'returns',
            Component: lazy(
              () => import('@/pages/admin/orders/ReturnsPage')
            ),
          },
          {
            path: 'returns/:id',
            Component: lazy(
              () => import('@/pages/admin/orders/ReturnDetailsPage')
            ),
          },

          // Admin Fallback
          {
            path: '*',
            Component: NotFoundPage,
          },
        ],
      },
    ],
  },
];
