// Route Guards & Layout Shells (`RouteGuards.jsx`)

import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import TimelessLoader from '@/components/common/TimelessLoader';
import MobifysLogo from '@/components/common/MobifysLogo';

// --- Lazy Imports & Loading Fallback ---
const AdminLayout = lazy(() => import('@/components/admin/layout/AdminLayout'));

export function RouteFallback() {
  return <TimelessLoader fullPage delayMs={450} />;
}

// --- Protected User Route Guard ---
export function ProtectedUserRoute() {
  const { user, initialized } = useSelector((state) => state.auth);
  const location = useLocation();

  const isBlockedUser = Boolean(
    user && (user.isBlocked || user.status === 'blocked')
  );

  if (!initialized) {
    return <RouteFallback />;
  }

  if (!user || isBlockedUser) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return <Outlet />;
}

// --- Protected Admin Route Guard ---
export function ProtectedAdminRoute() {
  const { admin, initialized } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!initialized) {
    return <RouteFallback />;
  }

  return admin ? (
    <Outlet />
  ) : (
    <Navigate
      to="/admin/login"
      state={{ from: location }}
      replace
    />
  );
}

// --- Guest-Only User Route Guard ---
export function GuestUserRoute() {
  const { user, initialized } = useSelector((state) => state.auth);
  const isBlockedUser = Boolean(
    user && (user.isBlocked || user.status === 'blocked')
  );

  if (!initialized) {
    return <RouteFallback />;
  }

  if (user && !isBlockedUser) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

// --- Guest-Only Admin Route Guard ---
export function GuestAdminRoute() {
  const { admin, initialized } = useSelector((state) => state.auth);

  if (!initialized) {
    return <RouteFallback />;
  }

  if (admin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <Outlet />;
}

// --- Admin Legal Shell ---
export function AdminLegalShell() {
  const { admin, initialized } = useSelector((state) => state.auth);

  if (!initialized) {
    return <RouteFallback />;
  }

  if (admin) {
    return <AdminLayout />;
  }

  return (
    <div className="admin-legal-public-shell">
      <header className="admin-legal-public-header">
        <Link to="/admin/login" className="admin-legal-public-brand">
          <div className="admin-legal-public-icon">
            <MobifysLogo title="Mobifys" />
          </div>

          <span className="admin-legal-public-title">
            mobifys<span style={{ color: '#ff5722' }}>.</span>
          </span>
        </Link>

        <span className="admin-legal-public-subtitle">
          ADMIN CONSOLE
        </span>
      </header>

      <main className="admin-legal-public-main">
        <Suspense fallback={<TimelessLoader section delayMs={150} />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
