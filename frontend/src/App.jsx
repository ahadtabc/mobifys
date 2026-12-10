// Root React Component (App Shell, Routing & Auth Bootstrapping)

import { Suspense, useEffect, useRef } from 'react';
import {
  BrowserRouter,
  useLocation,
  useNavigate,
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

// --- Route Matcher Helper ---
function AppRoutes() {
  return useRoutes([userRouteConfig, ...adminRouteConfig]);
}

// --- Session & Blocked-Account Monitor ---
function SessionMonitor() {
  // --- Component State & Hooks ---
  const { user } = useSelector((state) => state.auth);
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
        <SessionMonitor />

        <Suspense fallback={<RouteFallback />}>
          <AppRoutes />
        </Suspense>
      </AuthInitializer>
    </BrowserRouter>
  );
}
