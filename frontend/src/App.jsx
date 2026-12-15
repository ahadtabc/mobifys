// Root React Component (App Shell, Routing & Auth Bootstrapping)

import { Component, Suspense, useEffect, useRef } from 'react';
import {
  BrowserRouter,
  useLocation,
  useNavigate,
  useNavigationType,
  useRoutes,
} from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axiosInstance from '@/api/axiosInstance';
import {
  setAdmin,
  setAuthInitialized,
  setUser,
} from '@/redux/slices/authSlice';
import { RouteFallback } from '@/routes/RouteGuards';
import { userRouteConfig } from '@/routes/userRoutes';
import { adminRouteConfig } from '@/routes/adminRoutes';

// --- Root Error Boundary ---
class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            padding: '24px',
            textAlign: 'center',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#111827' }}>
            Something went wrong
          </h1>
          <p style={{ fontSize: '13.5px', color: '#6b7280', maxWidth: '380px' }}>
            We hit an unexpected rendering issue. Reload the page to continue.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              height: '40px',
              padding: '0 20px',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: '#ff5722',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// --- Route Matcher Helper ---
function AppRoutes() {
  return useRoutes([userRouteConfig, ...adminRouteConfig]);
}

// --- Scroll Manager (Resets Viewport on Route Changes & Back/Forward) ---
function ScrollToTop() {
  const { pathname, search, key } = useLocation();
  const navigationType = useNavigationType();
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    const pathnameChanged = prevPathnameRef.current !== pathname;
    prevPathnameRef.current = pathname;

    if (pathnameChanged || navigationType === 'POP') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname, search, key, navigationType]);

  return null;
}

// --- Session & Blocked-Account Monitor ---
function SessionMonitor() {
  // --- Component State & Hooks ---
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const lastCheckRef = useRef(0);

  // --- Listen for Forced Logout Events (useEffect) ---
  useEffect(() => {
    const handleForcedLogout = (event) => {
      const scope = event.detail?.scope;

      if (scope === 'admin') {
        if (!location.pathname.startsWith('/admin/login')) {
          navigate('/admin/login', { replace: true });
        }
      } else if (location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
    };

    window.addEventListener(
      'account-blocked-logout',
      handleForcedLogout
    );

    return () => {
      window.removeEventListener(
        'account-blocked-logout',
        handleForcedLogout
      );
    };
  }, [navigate, location.pathname]);

  // --- Re-verify Session on Window Focus (useEffect) ---
  useEffect(() => {
    if (!user?._id) {
      return undefined;
    }

    const verifyActiveUser = () => {
      const now = Date.now();

      if (now - lastCheckRef.current < 3000) {
        return;
      }

      lastCheckRef.current = now;

      axiosInstance.get('/user/auth/me').catch(() => {});
    };

    window.addEventListener('focus', verifyActiveUser);

    return () => {
      window.removeEventListener('focus', verifyActiveUser);
    };
  }, [user?._id]);

  // --- Sync Session when Restored from Browser Back/Forward Cache (useEffect) ---
  useEffect(() => {
    const handlePageShow = (event) => {
      if (!event.persisted) {
        return;
      }

      const isAdminPath = location.pathname.startsWith('/admin');
      const endpoint = isAdminPath ? '/admin/auth/me' : '/user/auth/me';

      axiosInstance
        .get(endpoint)
        .then((res) => {
          if (isAdminPath && res.data?.admin) {
            dispatch(setAdmin(res.data.admin));
          } else if (!isAdminPath && res.data?.user) {
            dispatch(setUser(res.data.user));
          }
        })
        .catch(() => {});
    };

    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [dispatch, location.pathname]);

  return null;
}

// --- Initial Auth Check on App Startup ---
function AuthInitializer({ children }) {
  const dispatch = useDispatch();
  const { initialized } = useSelector((state) => state.auth);

  // --- Load Current Session on Mount (useEffect) ---
  useEffect(() => {
    if (initialized) return undefined;

    const controller = new AbortController();

    const isAdminPath = window.location.pathname.startsWith('/admin');

    const endpoint = isAdminPath
      ? '/admin/auth/me'
      : '/user/auth/me';

    axiosInstance
      .get(endpoint, { signal: controller.signal })
      .then((res) => {
        if (isAdminPath && res.data?.admin) {
          dispatch(setAdmin(res.data.admin));
        } else if (!isAdminPath && res.data?.user) {
          dispatch(setUser(res.data.user));
        }
      })
      .catch((err) => {
        if (err.name !== 'CanceledError') {
          // Unauthenticated or network error.
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          dispatch(setAuthInitialized());
        }
      });

    return () => controller.abort();
  }, [dispatch, initialized]);

  return children;
}

// --- Root App Export & UI Render (JSX) ---
export default function App() {
  return (
    <BrowserRouter>
      <AuthInitializer>
        <ScrollToTop />
        <SessionMonitor />

        <AppErrorBoundary>
          <Suspense fallback={<RouteFallback />}>
            <AppRoutes />
          </Suspense>
        </AppErrorBoundary>
      </AuthInitializer>
    </BrowserRouter>
  );
}
