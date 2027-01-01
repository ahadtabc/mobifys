// AdminLayout: main shell with sidebar, topbar, and logout modal

import { Suspense, useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Package,
  Boxes,
  FolderTree,
  Award,
  ShoppingCart,
  RotateCcw,
  Users,
  Ticket,
  Gift,
  BarChart3,
  Star,
  LogOut,
  LayoutGrid,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { logoutAdminState } from '@/redux/slices/authSlice';
import TimelessLoader from '@/components/common/TimelessLoader';
import MobifysLogo from '@/components/common/MobifysLogo';
import '@/styles/components/admin/layout/AdminLayout.css';
import '@/styles/components/admin/layout/sidebarVariants.css';

// --- Config ---
const navSections = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Sales & Fulfillment',
    items: [
      { name: 'Orders', path: '/admin/orders', icon: ShoppingCart },
      { name: 'Returns', path: '/admin/returns', icon: RotateCcw },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { name: 'Products', path: '/admin/products', icon: Package },
      { name: 'Inventory', path: '/admin/inventory', icon: Boxes },
      { name: 'Categories', path: '/admin/categories', icon: FolderTree },
      { name: 'Brands', path: '/admin/brands', icon: Award },
      { name: 'Reviews', path: '/admin/reviews', icon: Star },
    ],
  },
  {
    label: 'Customers & Growth',
    items: [
      { name: 'Users', path: '/admin/users', icon: Users },
      { name: 'Coupons & Offers', path: '/admin/coupons', icon: Ticket },
      { name: 'Referrals', path: '/admin/referrals', icon: Gift },
      { name: 'Reports', path: '/admin/reports', icon: BarChart3 },
    ],
  },
];

const navItems = navSections.flatMap((section) => section.items);
export default function AdminLayout() {
  // --- State ---
  const { admin } = useSelector((state) => state.auth);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [breadcrumbDetail, setBreadcrumbDetailState] = useState(null);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname, state: locationState } = useLocation();
  const matchedNavItem =
    navItems.find(
      (item) => pathname === item.path || pathname.startsWith(`${item.path}/`),
    ) ||
    (pathname.startsWith('/admin/customers')
      ? { name: 'Users', path: '/admin/users' }
      : null);
  const currentPage =
    matchedNavItem?.name ||
    (pathname.startsWith('/admin/profile')
      ? 'Admin Profile'
      : pathname.startsWith('/admin/privacy-policy')
        ? 'Privacy Policy'
        : pathname.startsWith('/admin/terms')
          ? 'Terms of Service'
          : 'Dashboard');

  useEffect(() => {
    document.title = `${currentPage} | Mobifys Admin`;
  }, [currentPage]);

  const setBreadcrumbDetail = useCallback(
    (detail, targetPath = pathname) => {
      if (!detail) {
        setBreadcrumbDetailState(null);
        return;
      }
      if (typeof detail === 'string') {
        setBreadcrumbDetailState({ pathname: targetPath, label: detail });
        return;
      }
      setBreadcrumbDetailState({ pathname: targetPath, ...detail });
    },
    [pathname]
  );

  const staticBranchLabel =
    pathname === '/admin/categories/new'
      ? 'New Category'
      : pathname.startsWith('/admin/categories/edit/')
        ? 'Edit Category'
        : pathname === '/admin/brands/new'
          ? 'New Brand'
          : pathname.startsWith('/admin/brands/edit/')
            ? 'Edit Brand'
            : pathname === '/admin/products/new'
              ? 'New Product'
              : pathname.startsWith('/admin/products/edit/')
                ? 'Edit Product'
                : '';

  const detailForPath =
    breadcrumbDetail?.pathname === pathname ? breadcrumbDetail : null;
  const parentCrumbName =
    detailForPath?.parentName ||
    (locationState?.from === '/admin/inventory' ? 'Inventory' : matchedNavItem?.name || currentPage);
  const parentCrumbPath =
    detailForPath?.parentPath ||
    (locationState?.from === '/admin/inventory' ? '/admin/inventory' : matchedNavItem?.path || '');
  const activeBranchLabel =
    detailForPath?.label ||
    locationState?.breadcrumbLabel ||
    locationState?.orderNumber ||
    staticBranchLabel;

  const adminName = admin?.name || 'Admin User';
  const adminInitials = adminName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  // --- Effects ---
  useEffect(() => {
    if (!isLogoutModalOpen && !isMobileNavOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (isLogoutModalOpen && !isLoggingOut) {
          setIsLogoutModalOpen(false);
        } else if (isMobileNavOpen) {
          setIsMobileNavOpen(false);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isLogoutModalOpen, isLoggingOut, isMobileNavOpen]);

  // --- Handlers ---
  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await axiosInstance.post('/admin/auth/logout');
      dispatch(logoutAdminState());
      setIsLogoutModalOpen(false);
      toast.success('Logged out');
      navigate('/admin/login');
    } catch {
      toast.error('Logout failed');
    } finally {
      setIsLoggingOut(false);
    }
  };

  // --- Render ---
  return (
    <div className="admin-shell">
      {isMobileNavOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`admin-sidebar sb-v3 ${isMobileNavOpen ? 'is-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="admin-brand-icon">
            <MobifysLogo surface="dark" title="Mobifys" />
          </div>
          <div className="sidebar-brand-copy">
            <div className="sidebar-brand-name">
              mobifys<span style={{ color: '#ff5722' }}>.</span>
            </div>
            <div className="sidebar-brand-tag">ADMIN CONSOLE</div>
          </div>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={() => setIsMobileNavOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Admin navigation">
          {navSections.map((section) => (
            <div key={section.label} className="sidebar-nav-section">
              <div className="sidebar-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileNavOpen(false)}
                    className={({ isActive }) =>
                      isActive ? 'sidebar-link active' : 'sidebar-link'
                    }
                  >
                    <Icon size={17} />
                    <span>{item.name}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="admin-main-wrapper">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-mobile-menu-btn"
            onClick={() => setIsMobileNavOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>

          <nav className="topbar-breadcrumb" aria-label="Breadcrumb">
            <NavLink to="/admin/dashboard" className="topbar-console-link">
              <LayoutGrid size={14} />
              <span>Console</span>
            </NavLink>
            <ChevronRight size={16} aria-hidden="true" />
            {activeBranchLabel && parentCrumbPath ? (
              <>
                <Link to={parentCrumbPath} className="topbar-console-link">
                  <span>{parentCrumbName}</span>
                </Link>
                <ChevronRight size={16} aria-hidden="true" />
                <span className="topbar-current-page" aria-current="page">
                  {activeBranchLabel}
                </span>
              </>
            ) : (
              <span className="topbar-current-page" aria-current="page">
                {currentPage}
              </span>
            )}
          </nav>

          <div className="topbar-actions">
            <Link
              to="/admin/profile"
              className={`admin-profile-pill ${pathname === '/admin/profile' ? 'is-active' : ''}`}
              title="Open Admin Profile"
            >
              {admin?.profileImage ? (
                <img src={admin.profileImage} alt="" className="admin-avatar-circle" />
              ) : (
                <span className="admin-avatar-circle">{adminInitials}</span>
              )}
              <span className="admin-profile-copy">
                <span className="admin-profile-name">{adminName}</span>
                <span className="admin-role-badge">ADMIN</span>
              </span>
            </Link>

            <span className="admin-topbar-divider" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setIsLogoutModalOpen(true)}
              className="btn-admin-logout"
            >
              <LogOut size={14} /> Log Out
            </button>
          </div>
        </header>

        <main className="admin-content-area">
          <Suspense fallback={<TimelessLoader section delayMs={150} />}>
            <div key={pathname} className="admin-page-transition">
              <Outlet context={{ setBreadcrumbDetail }} />
            </div>
          </Suspense>

          <footer className="admin-console-footer">
            Â© 2027 mobifys. All rights reserved.
          </footer>
        </main>
      </div>

      {/* Logout Modal */}
      {isLogoutModalOpen && (
        <div
          className="admin-logout-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isLoggingOut) {
              setIsLogoutModalOpen(false);
            }
          }}
        >
          <div
            className="admin-logout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-logout-title"
            aria-describedby="admin-logout-description"
          >
            <div className="admin-logout-icon">
              <LogOut size={23} />
            </div>
            <h2 id="admin-logout-title">Sign out?</h2>
            <p id="admin-logout-description">
              Are you sure you want to sign out of the Admin Console?
            </p>
            <div className="admin-logout-actions">
              <button
                type="button"
                className="admin-logout-cancel"
                onClick={() => setIsLogoutModalOpen(false)}
                disabled={isLoggingOut}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-logout-confirm"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}