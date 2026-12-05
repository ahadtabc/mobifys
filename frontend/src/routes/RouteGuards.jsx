import { lazy, useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axiosInstance from '@/api/axiosInstance';
import { logoutUserState, setUser } from '@/redux/slices/authSlice';
import OrbitLoader from '@/components/common/OrbitLoader';
import mobifysLogo from '@/assets/mobifys-logo.png';

const AdminLayout = lazy(() => import('@/components/admin/layout/AdminLayout'));

export function RouteFallback() {
  return <OrbitLoader fullPage delayMs={450} />;
}

export function ProtectedUserRoute() {
  const { user, initialized } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const location = useLocation();

  const [verifiedPathKey, setVerifiedPathKey] = useState(null);

  const currentPathKey = `${location.pathname}${location.search}`;
  const userId = user?._id;

  const isBlockedUser = Boolean(
    user && (user.isBlocked || user.status === 'blocked')
  );

  useEffect(() => {
    if (!initialized || !userId || isBlockedUser) {
      return undefined;
    }

    let active = true;

    axiosInstance
      .get('/user/auth/me')
      .then(({ data }) => {
        if (!active) return;

        if (data?.user?.isBlocked || data?.user?.status === 'blocked') {
          dispatch(logoutUserState());
          return;
        }

        dispatch(setUser(data.user));
        setVerifiedPathKey(currentPathKey);
      })
      .catch(() => {
        if (active) {
          setVerifiedPathKey(currentPathKey);
        }
      });

    return () => {
      active = false;
    };
  }, [
    initialized,
    userId,
    isBlockedUser,
    currentPathKey,
    dispatch,
  ]);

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

  if (verifiedPathKey !== currentPathKey) {
    return <RouteFallback />;
  }

  return <Outlet />;
}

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
            <img src={mobifysLogo} alt="Mobifys" />
          </div>

          <span className="admin-legal-public-title">
            mobifys<span style={{ color: '#ff5521' }}>.</span>
          </span>
        </Link>

        <span className="admin-legal-public-subtitle">
          ADMIN CONSOLE
        </span>
      </header>

      <main className="admin-legal-public-main">
        <Outlet />
      </main>
    </div>
  );
}
