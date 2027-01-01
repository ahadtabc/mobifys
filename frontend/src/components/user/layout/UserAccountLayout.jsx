// User Account Layout: shared sidebar, breadcrumbs, and page outlet

import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  User,
  MapPin,
  ShieldCheck,
  Wallet,
  Gift,
  Package,
  Heart,
  LogOut,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react';
import TimelessLoader from '@/components/common/TimelessLoader';
import '@/styles/components/user/layout/UserAccountLayout.css';

// --- Config & Helpers ---
const accountNavSections = [
  {
    label: 'Account',
    items: [
      { name: 'My Profile', path: '/profile', icon: User, end: true },
      { name: 'Addresses', path: '/profile/addresses', icon: MapPin },
      { name: 'Account Security', path: '/profile/security', icon: ShieldCheck },
    ],
  },
  {
    label: 'Orders & Shopping',
    items: [
      { name: 'My Orders', path: '/profile/orders', icon: Package },
      { name: 'My Wishlist', path: '/profile/wishlist', icon: Heart },
    ],
  },
  {
    label: 'Wallet & Rewards',
    items: [
      { name: 'My Wallet', path: '/profile/wallet', icon: Wallet },
      { name: 'Refer & Earn', path: '/profile/referral', icon: Gift },
    ],
  },
];

function getPageTitle(pathname) {
  if (pathname === '/profile/addresses/new') return 'Add New Address';
  if (pathname.startsWith('/profile/addresses/edit/')) return 'Edit Address';
  if (pathname.startsWith('/profile/addresses')) return 'Addresses';
  if (pathname.startsWith('/profile/security') || pathname.startsWith('/profile/edit')) {
    return 'Account Security';
  }
  if (pathname.startsWith('/profile/wallet')) return 'My Wallet';
  if (pathname.startsWith('/profile/referral')) return 'Refer & Earn';
  if (pathname.startsWith('/profile/orders')) return 'My Orders';
  if (pathname.startsWith('/profile/wishlist')) return 'My Wishlist';
  return 'My Profile';
}

function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U'
  );
}

export default function UserAccountLayout() {
  // --- State ---
  const { user } = useSelector((state) => state.auth);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const { pathname } = useLocation();

  const currentPage = getPageTitle(pathname);
  const userName = user?.name || 'Mobifys Member';
  const userInitials = getInitials(userName);
  const wishlistCount = user?.wishlist?.length || 0;
  const isGoogleUser = Boolean(user?.isGoogleUser);
  const visibleNavSections = accountNavSections.map((section) => ({
    ...section,
    items: isGoogleUser
      ? section.items.filter((item) => item.path !== '/profile/security')
      : section.items,
  }));

  // --- Effects ---
  useEffect(() => {
    if (!isMobileNavOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileNavOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileNavOpen]);

  // --- Render ---
  return (
    <div className="user-account-shell">
      {isMobileNavOpen && (
        <div
          className="account-sidebar-backdrop"
          onClick={() => setIsMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`account-sidebar ${isMobileNavOpen ? 'is-open' : ''}`}>
        <div className="account-sidebar-header">
          <div className="account-sidebar-identity">
            {user?.profileImage ? (
              <img
                src={user.profileImage}
                alt={userName}
                className="account-sidebar-avatar"
              />
            ) : (
              <span className="account-sidebar-avatar">{userInitials}</span>
            )}
            <div className="account-sidebar-copy">
              <div className="account-sidebar-name">{userName}</div>
              {user?.email && (
                <div className="account-sidebar-email">{user.email}</div>
              )}
            </div>
          </div>

          <button
            type="button"
            className="account-sidebar-close"
            onClick={() => setIsMobileNavOpen(false)}
            aria-label="Close account menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="account-sidebar-nav" aria-label="Account navigation">
          {visibleNavSections.map((section) => (
            <div key={section.label} className="account-sidebar-section">
              <div className="account-sidebar-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={() => setIsMobileNavOpen(false)}
                    className={({ isActive }) =>
                      isActive ? 'account-sidebar-link active' : 'account-sidebar-link'
                    }
                  >
                    <Icon size={17} />
                    <span className="account-sidebar-link-label">{item.name}</span>
                    {item.path === '/profile/wishlist' && wishlistCount > 0 && (
                      <span className="account-sidebar-badge">{wishlistCount}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sign Out */}
        <div className="account-sidebar-footer">
          <button
            type="button"
            className="account-sidebar-signout"
            onClick={() => {
              setIsMobileNavOpen(false);
              window.dispatchEvent(new Event('open-user-logout-confirmation'));
            }}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="account-main-wrapper">
        {/* Breadcrumb Bar */}
        <div className="account-breadcrumb-bar">
          <button
            type="button"
            className="account-mobile-menu-btn"
            onClick={() => setIsMobileNavOpen(true)}
            aria-label="Open account menu"
          >
            <Menu size={17} />
            <span>Menu</span>
          </button>

          <nav className="account-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={13} aria-hidden="true" />
            {currentPage !== 'My Profile' && (
              <>
                <Link to="/profile">My Profile</Link>
                <ChevronRight size={13} aria-hidden="true" />
              </>
            )}
            <strong aria-current="page">{currentPage}</strong>
          </nav>
        </div>

        {/* Content */}
        <div className="account-content-area">
          <Suspense fallback={<TimelessLoader section delayMs={150} />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
