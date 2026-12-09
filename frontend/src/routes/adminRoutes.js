import { createElement, lazy } from 'react';
import { Navigate } from 'react-router-dom';
import { AdminLegalShell, ProtectedAdminRoute } from './RouteGuards';

const PrivacyPolicyPage = lazy(
  () => import('@/pages/shared/PrivacyPolicyPage')
);
const TermsPage = lazy(() => import('@/pages/shared/TermsPage'));

export const adminRouteConfig = [
  // Admin Authentication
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
            path: 'orders/:orderId',
            Component: lazy(
              () => import('@/pages/admin/orders/OrderDetailsPage')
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

          // Admin Fallback
          {
            path: '*',
            element: createElement('div', null, 'Module coming soon'),
          },
        ],
      },
    ],
  },
];
