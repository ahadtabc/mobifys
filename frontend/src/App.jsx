
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axiosInstance from './api/axiosInstance';
import {
  logoutUserState,
  setAdmin,
  setAuthInitialized,
  setUser,
} from './redux/slices/authSlice';
import mobifysLogo from './assets/mobifys-logo.png';

// Eagerly loaded shell & primary landing page
import UserLayout from './components/user/UserLayout';
import HomePage from './pages/user/HomePage';

// Lazy-loaded User Auth & Account Pages
const UserLogin = lazy(() => import('./pages/user/UserLogin'));
const UserSignup = lazy(() => import('./pages/user/UserSignup'));
const VerifyEmailOtp = lazy(() => import('./pages/user/VerifyEmailOtp'));
const UserForgotPassword = lazy(
  () => import('./pages/user/UserForgotPassword')
);
const UserVerifyResetOtp = lazy(
  () => import('./pages/user/UserVerifyResetOtp')
);
const UserResetPassword = lazy(
  () => import('./pages/user/UserResetPassword')
);
const UserProfile = lazy(() => import('./pages/user/UserProfile'));
const UserComingSoon = lazy(
  () => import('./pages/user/UserComingSoon')
);
const EditProfile = lazy(() => import('./pages/user/EditProfile'));
const ManageAddresses = lazy(
  () => import('./pages/user/ManageAddresses')
);
const AddressFormPage = lazy(
  () => import('./pages/user/AddressFormPage')
);
const ContactPage = lazy(() => import('./pages/user/ContactPage'));
const AboutPage = lazy(() => import('./pages/user/AboutPage'));

// Lazy-loaded Product & Cart Pages
const ProductListingPage = lazy(
  () => import('./pages/user/ProductListingPage')
);
const ProductDetailsPage = lazy(
  () => import('./pages/user/ProductDetailsPage')
);
const CartPage = lazy(() => import('./pages/user/CartPage'));

// Lazy-loaded Shared Pages
const PrivacyPolicyPage = lazy(
  () => import('./pages/shared/PrivacyPolicyPage')
);
const TermsPage = lazy(
  () => import('./pages/shared/TermsPage')
);

// Lazy-loaded Admin Console Bundle
const AdminLayout = lazy(
  () => import('./components/admin/AdminLayout')
);
const AdminLogin = lazy(
  () => import('./pages/admin/AdminLogin')
);
const AdminForgotPassword = lazy(
  () => import('./pages/admin/AdminForgotPassword')
);
const AdminProfile = lazy(
  () => import('./pages/admin/AdminProfile')
);
const UsersList = lazy(() => import('./pages/admin/UsersList'));
const UserDetails = lazy(() => import('./pages/admin/UserDetails'));
const CategoriesList = lazy(
  () => import('./pages/admin/CategoriesList')
);
const CategoryFormPage = lazy(
  () => import('./pages/admin/CategoryFormPage')
);
const CategoryDetails = lazy(
  () => import('./pages/admin/CategoryDetails')
);
const ProductsList = lazy(
  () => import('./pages/admin/ProductsList')
);
const ProductFormPage = lazy(
  () => import('./pages/admin/ProductFormPage')
);

const FALLBACK_STYLE = {
  minHeight: 'calc(100vh - 120px)',
  padding: '48px 24px',
  textAlign: 'center',
  fontSize: '13px',
  color: '#6b7280',
};

function RouteFallback() {
  return <div style={FALLBACK_STYLE}>Loading...</div>;
}

// Protected User Routes
function ProtectedUserRoute() {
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

// Protected Admin Routes
function ProtectedAdminRoute() {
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

// Admin Legal Shell
function AdminLegalShell() {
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

// Session Monitor
function SessionMonitor() {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const location = useLocation();

  const lastCheckRef = useRef(0);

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

// Authentication Initializer
function AuthInitializer({ children }) {
  const dispatch = useDispatch();
  const { initialized } = useSelector((state) => state.auth);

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

// Main App
export default function App() {
  return (
    <BrowserRouter>
      <AuthInitializer>
        <SessionMonitor />

        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* User Storefront Routes */}
            <Route path="/" element={<UserLayout />}>
              <Route index element={<HomePage />} />

              {/* User Authentication */}
              <Route path="login" element={<UserLogin />} />
              <Route path="signup" element={<UserSignup />} />
              <Route path="verify-otp" element={<VerifyEmailOtp />} />

              <Route
                path="forgot-password"
                element={<UserForgotPassword />}
              />

              <Route
                path="forgot-password/verify-otp"
                element={<UserVerifyResetOtp />}
              />

              <Route
                path="reset-password"
                element={<UserResetPassword />}
              />

              {/* Public Pages */}
              <Route path="contact" element={<ContactPage />} />
              <Route path="support" element={<Navigate to="/contact" replace />} />
              <Route path="about" element={<AboutPage />} />

              <Route
                path="privacy-policy"
                element={<PrivacyPolicyPage audience="user" />}
              />

              <Route
                path="terms"
                element={<TermsPage audience="user" />}
              />

              {/* Public Product Routes */}
              <Route
                path="products"
                element={<ProductListingPage />}
              />

              <Route
                path="products/:idOrSlug"
                element={<ProductDetailsPage />}
              />

              {/* Protected User Routes */}
              <Route element={<ProtectedUserRoute />}>
                {/* User Profile */}
                <Route path="profile" element={<UserProfile />} />

                <Route
                  path="profile/orders"
                  element={<UserComingSoon title="My Orders" />}
                />

                <Route
                  path="profile/wishlist"
                  element={<UserComingSoon title="My Wishlist" />}
                />

                <Route
                  path="profile/edit"
                  element={<EditProfile />}
                />

                {/* Address Management */}
                <Route
                  path="profile/addresses"
                  element={<ManageAddresses />}
                />

                <Route
                  path="profile/addresses/new"
                  element={<AddressFormPage />}
                />

                <Route
                  path="profile/addresses/edit/:id"
                  element={<AddressFormPage />}
                />

                {/* Protected Shopping Cart */}
                <Route
                  path="cart"
                  element={<CartPage />}
                />
              </Route>

              {/* User Fallback */}
              <Route
                path="*"
                element={<Navigate to="/" replace />}
              />
            </Route>

            {/* Admin Authentication */}
            <Route
              path="/admin/login"
              element={<AdminLogin />}
            />

            <Route
              path="/admin/forgot-password"
              element={<AdminForgotPassword />}
            />

            {/* Admin Legal Routes */}
            <Route element={<AdminLegalShell />}>
              <Route
                path="/admin/privacy-policy"
                element={<PrivacyPolicyPage audience="admin" />}
              />

              <Route
                path="/admin/terms"
                element={<TermsPage audience="admin" />}
              />
            </Route>

            {/* Protected Admin Console Routes */}
            <Route element={<ProtectedAdminRoute />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route
                  index
                  element={<Navigate to="users" replace />}
                />

                <Route
                  path="dashboard"
                  element={<div>Dashboard Overview</div>}
                />

                {/* User Management */}
                <Route path="users" element={<UsersList />} />
                <Route path="users/:id" element={<UserDetails />} />

                <Route
                  path="customers"
                  element={<Navigate to="/admin/users" replace />}
                />

                <Route
                  path="customers/:id"
                  element={<UserDetails />}
                />

                {/* Admin Profile */}
                <Route
                  path="profile"
                  element={<AdminProfile />}
                />

                {/* Category Management */}
                <Route
                  path="categories"
                  element={<CategoriesList />}
                />

                <Route
                  path="categories/new"
                  element={<CategoryFormPage />}
                />

                <Route
                  path="categories/edit/:id"
                  element={<CategoryFormPage />}
                />

                <Route
                  path="categories/:id"
                  element={<CategoryDetails />}
                />

                {/* Product Management */}
                <Route
                  path="products"
                  element={<ProductsList />}
                />

                <Route
                  path="products/new"
                  element={<ProductFormPage />}
                />

                <Route
                  path="products/edit/:id"
                  element={<ProductFormPage />}
                />

                {/* Admin Fallback */}
                <Route
                  path="*"
                  element={<div>Module coming soon</div>}
                />
              </Route>
            </Route>
          </Routes>
        </Suspense>
      </AuthInitializer>
    </BrowserRouter>
  );
}
