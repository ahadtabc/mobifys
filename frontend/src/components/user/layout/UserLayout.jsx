// User Layout: storefront shell with header, subnav, modal, and footer

import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Search,
  MapPin,
  Heart,
  ShoppingCart,
  User,
  LayoutGrid,
  Mail,
  Clock,
  ChevronDown,
  Package,
  Wallet,
  Gift,
  Headset,
  LogOut,
  Copy,
  Menu,
  ChevronRight,
  ShieldCheck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

import axiosInstance from '@/api/axiosInstance';
import { logoutUserState } from '@/redux/slices/authSlice';
import { setCartData } from '@/redux/slices/cartSlice';

import mobifysLogo from '@/assets/mobifys-logo.png';
import GoogleBadge from '@/components/common/GoogleBadge';
import VerifiedBadge from '@/components/common/VerifiedBadge';
import OrbitLoader from '@/components/common/OrbitLoader';
import './UserLayout.css';

// --- Constants ---
const AUTH_SUBNAV_HIDDEN_PATHS = new Set([
  '/login',
  '/signup',
  '/verify-otp',
  '/forgot-password',
  '/forgot-password/verify-otp',
  '/reset-password',
]);

const FALLBACK_SEARCH_PRODUCTS = [
  'Tesla Optimus',
  'Unitree Go2 Pro Dog',
  'Boston Dynamics Spot',
  'Narwal Freo Z Ultra',
  'Eilik Desktop Companion',
  'Figure 02 Commercial',
];

export default function UserLayout() {
  // --- State ---
  const { user } = useSelector((state) => state.auth);
  const { totalItems = 0 } = useSelector((state) => state.cart);
  const wishlistCount = user?.wishlist?.length || 0;

  const [defaultAddress, setDefaultAddress] = useState(null);
  const [subnavCategories, setSubnavCategories] = useState([]);
  const location = useLocation();
  const normalizedPath = location.pathname.replace(/\/+$/, '');
  const showSubnav = !AUTH_SUBNAV_HIDDEN_PATHS.has(normalizedPath);
  const catalogSearchParams =
    location.pathname === '/products'
      ? new URLSearchParams(location.search)
      : null;
  const urlSearchQuery = catalogSearchParams?.get('search') || '';
  const activeCategorySlugs = (catalogSearchParams?.get('category') || '')
    .split(',')
    .filter(Boolean);
  const isAllHardwareActive =
    location.pathname === '/products' && activeCategorySlugs.length === 0;

  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [searchQuery, setSearchQuery] = useState(urlSearchQuery);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearchQuery);
  const [searchProductNames, setSearchProductNames] = useState(FALLBACK_SEARCH_PRODUCTS);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [typedState, setTypedState] = useState({ index: 0, subIndex: 0, deleting: false });

  if (urlSearchQuery !== prevUrlSearch) {
    setPrevUrlSearch(urlSearchQuery);
    setSearchQuery(urlSearchQuery);
  }

  const displayedAddress = user?._id ? defaultAddress : null;

  const accountMenuRef = useRef(null);
  const accountMenuTriggerRef = useRef(null);
  const mobileMenuTriggerRef = useRef(null);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '';

  const scrollViewportToTop = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  // --- Search Handlers ---
  const handleSearch = (event) => {
    event.preventDefault();

    const query = searchQuery.trim();
    const params =
      location.pathname === '/products'
        ? new URLSearchParams(location.search)
        : new URLSearchParams();

    params.delete('page');
    if (query) {
      params.set('search', query);
    } else {
      params.delete('search');
    }

    const qs = params.toString();
    scrollViewportToTop();
    navigate(qs ? `/products?${qs}` : '/products');
  };

  const handleClearSearch = () => {
    setSearchQuery('');

    if (location.pathname === '/products') {
      const params = new URLSearchParams(location.search);
      params.delete('search');
      params.delete('page');
      const qs = params.toString();
      navigate(qs ? `/products?${qs}` : '/products');
    }
  };

  // --- Effects ---
  useEffect(() => {
    if (!user?._id) {
      dispatch(setCartData({ items: [] }));
      return undefined;
    }

    let active = true;

    const fetchCart = async () => {
      try {
        const { data } = await axiosInstance.get('/user/cart');

        if (active && data?.cart) {
          dispatch(setCartData(data.cart));
        }
      } catch (err) {
        if (active && !err?.isBlockedLogout) {
          toast.error('Could not load your cart');
        }
      }
    };

    fetchCart();

    return () => {
      active = false;
    };
  }, [user?._id, dispatch]);

  useEffect(() => {
    if (!user?._id) {
      return undefined;
    }

    let active = true;

    const fetchDefaultAddress = async () => {
      try {
        const { data } = await axiosInstance.get('/user/addresses');

        if (active) {
          setDefaultAddress(
            data.addresses.find((address) => address.isDefault) || null
          );
        }
      } catch (err) {
        if (active) {
          setDefaultAddress(null);

          if (!err?.isBlockedLogout) {
            toast.error('Could not load your delivery address');
          }
        }
      }
    };

    fetchDefaultAddress();

    window.addEventListener('addresses-updated', fetchDefaultAddress);

    return () => {
      active = false;
      window.removeEventListener('addresses-updated', fetchDefaultAddress);
    };
  }, [user?._id]);

  useEffect(() => {
    let active = true;

    const fetchStorefrontCategories = async () => {
      try {
        const { data } = await axiosInstance.get('/user/categories');

        if (active && Array.isArray(data?.categories)) {
          setSubnavCategories(data.categories);
        }
      } catch {
        // Keep existing categories if the request fails.
      }
    };

    fetchStorefrontCategories();

    window.addEventListener('focus', fetchStorefrontCategories);
    window.addEventListener('categories-updated', fetchStorefrontCategories);

    return () => {
      active = false;

      window.removeEventListener('focus', fetchStorefrontCategories);
      window.removeEventListener('categories-updated', fetchStorefrontCategories);
    };
  }, []);

  useEffect(() => {
    let active = true;
    axiosInstance
      .get('/products', { params: { limit: 15 } })
      .then(({ data }) => {
        if (!active || !Array.isArray(data?.products)) return;
        const names = data.products
          .map((p) => String(p?.name || '').trim())
          .filter(Boolean);
        if (names.length > 0) {
          setSearchProductNames(names);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (searchQuery || isSearchFocused || searchProductNames.length === 0) {
      return undefined;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      return undefined;
    }

    const currentName =
      searchProductNames[typedState.index % searchProductNames.length] || '';

    let delay = typedState.deleting ? 38 : 72;
    if (!typedState.deleting && typedState.subIndex >= currentName.length) {
      delay = 1400;
    } else if (typedState.deleting && typedState.subIndex === 0) {
      delay = 260;
    }

    const timer = setTimeout(() => {
      setTypedState((prev) => {
        const word =
          searchProductNames[prev.index % searchProductNames.length] || '';

        if (!prev.deleting) {
          if (prev.subIndex < word.length) {
            return { ...prev, subIndex: prev.subIndex + 1 };
          }
          return { ...prev, deleting: true };
        }

        if (prev.subIndex > 0) {
          return { ...prev, subIndex: prev.subIndex - 1 };
        }

        return {
          index: (prev.index + 1) % searchProductNames.length,
          subIndex: 0,
          deleting: false,
        };
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [searchQuery, isSearchFocused, searchProductNames, typedState]);

  useEffect(() => {
    if (!isAccountMenuOpen && !isLogoutModalOpen) {
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (
        isAccountMenuOpen &&
        !isLogoutModalOpen &&
        !accountMenuRef.current?.contains(event.target)
      ) {
        setIsAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (isLogoutModalOpen) {
          setIsLogoutModalOpen(false);
        } else {
          setIsAccountMenuOpen(false);
          accountMenuTriggerRef.current?.focus();
        }
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen, isLogoutModalOpen]);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return undefined;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
        mobileMenuTriggerRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const openLogoutConfirmation = () => {
      setIsAccountMenuOpen(false);
      setIsMobileMenuOpen(false);
      setIsLogoutModalOpen(true);
    };

    window.addEventListener(
      'open-user-logout-confirmation',
      openLogoutConfirmation
    );

    return () => {
      window.removeEventListener(
        'open-user-logout-confirmation',
        openLogoutConfirmation
      );
    };
  }, []);

  // --- Account Handlers ---
  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);

      await axiosInstance.post('/user/auth/logout');

      dispatch(logoutUserState());
      dispatch(setCartData({ items: [] }));

      setIsAccountMenuOpen(false);
      setIsMobileMenuOpen(false);
      setIsLogoutModalOpen(false);
      setDefaultAddress(null);

      toast.success('Signed out');
      navigate('/login');
    } catch {
      toast.error('Logout failed');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const closeAccountMenu = () => {
    setIsAccountMenuOpen(false);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  const handleMobileLinkClick = () => {
    closeMobileMenu();
    scrollViewportToTop();
  };

  const handleCopyReferralCode = async () => {
    if (!user?.referralCode) return;

    try {
      await navigator.clipboard.writeText(user.referralCode);
      toast.success('Referral code copied');
    } catch {
      toast.error('Could not copy the referral code');
    }
  };

  // --- Render ---
  return (
    <div className="store-shell">
      {/* Header */}
      <header className="store-header">
        <div className="store-topbar">
          {/* Brand & Mobile Hamburger */}
          <div className="store-brand-group">
            <button
              ref={mobileMenuTriggerRef}
              type="button"
              className="store-mobile-menu-btn"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              aria-controls="store-mobile-drawer"
            >
              <Menu size={20} />
            </button>

            <Link to="/" className="store-brand" onClick={scrollViewportToTop}>
              <div className="store-brand-badge">
                <img src={mobifysLogo} alt="Mobifys logo" />
              </div>

              <span className="store-brand-name">
                mobifys<span className="store-brand-dot">.</span>
              </span>
            </Link>
          </div>

          <form className="store-search-bar" onSubmit={handleSearch}>
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              placeholder={isSearchFocused ? 'Search products...' : ''}
              aria-label="Search products"
            />

            {!searchQuery && !isSearchFocused && (
              <span className="store-search-animated-placeholder" aria-hidden="true">
                <span className="store-search-prefix">Search&nbsp;</span>
                <span className="store-search-typed">
                  {(() => {
                    const currentWord =
                      searchProductNames[
                        typedState.index % searchProductNames.length
                      ] || '';
                    const reducedMotion =
                      typeof window !== 'undefined' &&
                      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
                    return reducedMotion
                      ? currentWord
                      : currentWord.slice(0, typedState.subIndex);
                  })()}
                </span>
                <span className="store-search-caret" />
              </span>
            )}

            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="store-search-clear-btn"
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}

            <button
              type="submit"
              className="store-search-btn"
              aria-label="Search"
            >
              <Search size={15} />
            </button>
          </form>

          <div className="store-delivery-actions">
            <Link
              to={user ? '/profile/addresses' : '/login'}
              className="store-deliver-box"
              title={
                displayedAddress
                  ? `${[
                      displayedAddress.address,
                      displayedAddress.street,
                      displayedAddress.city,
                      displayedAddress.state,
                    ]
                      .filter(Boolean)
                      .join(', ')} ${displayedAddress.pin || ''}`
                  : 'Set delivery address'
              }
            >
              <MapPin size={16} color="#ff5722" />

              <div>
                <div className="store-deliver-label">DELIVER TO</div>

                <div className="store-deliver-city">
                  {displayedAddress
                    ? `${displayedAddress.city} · ${displayedAddress.pin}`
                    : user
                      ? 'Add delivery address'
                      : 'Set delivery location'}
                </div>
              </div>
            </Link>

            <span
              className="store-header-divider"
              aria-hidden="true"
            />

            <div className="store-header-actions">
              <Link
                to="/profile/wishlist"
                className="header-icon-btn header-wishlist-btn"
                title="Wishlist"
                aria-label={
                  wishlistCount > 0
                    ? `Wishlist, ${wishlistCount} items`
                    : 'Wishlist'
                }
              >
                <Heart size={20} />

                {wishlistCount > 0 && (
                  <span className="icon-count-badge">{wishlistCount}</span>
                )}
              </Link>

              {user ? (
                <div className="account-menu-wrap" ref={accountMenuRef}>
                  <button
                    ref={accountMenuTriggerRef}
                    type="button"
                    className="btn-account-pill"
                    aria-expanded={isAccountMenuOpen}
                    aria-controls="account-menu-panel"
                    onClick={() =>
                      setIsAccountMenuOpen((isOpen) => !isOpen)
                    }
                  >
                    {user.profileImage ? (
                      <img
                        src={user.profileImage}
                        alt=""
                        className="account-pill-avatar"
                      />
                    ) : (
                      <span className="account-pill-avatar">
                        {initials}
                      </span>
                    )}

                    <span className="account-pill-name">
                      {user.name}
                    </span>

                    <ChevronDown
                      className={`account-pill-chevron${
                        isAccountMenuOpen ? ' is-open' : ''
                      }`}
                      size={14}
                    />
                  </button>

                  {isAccountMenuOpen && (
                    <section
                      className="account-menu-panel"
                      id="account-menu-panel"
                      aria-label="Your Mobifys account"
                    >
                      <svg
                        className="account-menu-tail"
                        viewBox="0 0 24 12"
                        aria-hidden="true"
                      >
                        <path
                          d="M 0 11 L 12 1 L 24 11 V 12.5 H 0 Z"
                          fill="#ffffff"
                        />
                        <path
                          d="M 0 11 L 12 1 L 24 11"
                          fill="none"
                          stroke="#e5e7eb"
                          strokeWidth="1.15"
                          strokeLinejoin="miter"
                        />
                      </svg>
                      <div className="account-menu-identity">
                        {user.profileImage ? (
                          <img
                            src={user.profileImage}
                            alt=""
                            className="account-menu-avatar"
                          />
                        ) : (
                          <span className="account-menu-avatar">
                            {initials}
                          </span>
                        )}

                        <div className="account-menu-identity-copy">
                          <div className="account-menu-name-row">
                            <strong>{user.name}</strong>
                            {user.isGoogleUser ? <GoogleBadge /> : <VerifiedBadge />}
                          </div>
                          <span>{user.email}</span>
                        </div>
                      </div>

                      <nav
                        className="account-menu-links"
                        aria-label="Account options"
                      >
                        <Link to="/profile" onClick={closeAccountMenu}>
                          <User size={19} />
                          <span>My Profile</span>
                        </Link>

                        <Link
                          to="/profile/orders"
                          onClick={closeAccountMenu}
                        >
                          <Package size={19} />
                          <span>My Orders</span>
                        </Link>

                        <Link
                          to="/profile/wallet"
                          onClick={closeAccountMenu}
                        >
                          <Wallet size={19} />
                          <span>My Wallet</span>

                          <strong className="account-menu-value">
                            ₹
                            {(user.walletBalance || 0).toLocaleString(
                              'en-IN'
                            )}
                            .00
                          </strong>
                        </Link>

                        <div className="account-menu-referral-option">
                          <Link
                            to="/profile/referral"
                            onClick={closeAccountMenu}
                          >
                            <Gift size={19} />
                            <span>Refer &amp; Earn</span>
                          </Link>

                          {user.referralCode && (
                            <button
                              type="button"
                              className="account-menu-copy-code"
                              onClick={handleCopyReferralCode}
                              aria-label={`Copy referral code ${user.referralCode}`}
                              title="Copy referral code"
                            >
                              <span>{user.referralCode}</span>
                              <Copy size={14} />
                            </button>
                          )}
                        </div>

                        <Link
                          to="/contact"
                          onClick={closeAccountMenu}
                        >
                          <Headset size={19} />
                          <span>Support</span>
                        </Link>
                      </nav>

                      <div className="account-menu-footer">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAccountMenuOpen(false);
                            setIsLogoutModalOpen(true);
                          }}
                        >
                          <LogOut size={18} />
                          Sign Out
                        </button>
                      </div>
                    </section>
                  )}
                </div>
              ) : (
                <Link
                  to="/login"
                  className="btn-account-pill btn-account-login"
                >
                  <User size={15} />
                  <span>Login</span>
                </Link>
              )}

              <Link
                to="/cart"
                className="header-icon-btn header-cart-btn"
                title="Shopping Cart"
                onClick={scrollViewportToTop}
                aria-label={
                  totalItems > 0
                    ? `Cart, ${totalItems} items`
                    : 'Shopping Cart'
                }
              >
                <div className="header-cart-icon">
                  <ShoppingCart size={20} />

                  {totalItems > 0 && (
                    <span className="icon-count-badge">{totalItems}</span>
                  )}
                </div>

                <span>Cart</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Subnav */}
        {showSubnav && (
          <nav className="store-subnav" aria-label="Store categories">
            <div className="store-subnav-inner">
              <div className="subnav-left">
                <Link
                  to="/products"
                  className={`categories-pill${isAllHardwareActive ? ' active' : ''}`}
                  onClick={scrollViewportToTop}
                >
                  <LayoutGrid size={14} />
                  <span>All Hardware</span>
                </Link>

                <span className="subnav-divider" aria-hidden="true" />

                {subnavCategories.map((category) => {
                  const isCategoryActive = activeCategorySlugs.includes(
                    category.slug
                  );

                  return (
                    <Link
                      key={category._id}
                      to={`/products?category=${encodeURIComponent(
                        category.slug
                      )}`}
                      className={`subnav-link${isCategoryActive ? ' active' : ''}`}
                      onClick={scrollViewportToTop}
                    >
                      {category.name}
                    </Link>
                  );
                })}
              </div>

              <div className="subnav-right">
                <NavLink
                  to="/contact"
                  className={({ isActive }) =>
                    `subnav-link${isActive ? ' active' : ''}`
                  }
                >
                  <Headset size={14} />
                  <span>Contact</span>
                </NavLink>

                <NavLink
                  to="/about"
                  className={({ isActive }) =>
                    `subnav-link${isActive ? ' active' : ''}`
                  }
                >
                  About Us
                </NavLink>
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div
          className="store-mobile-backdrop"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      <aside
        id="store-mobile-drawer"
        className={`store-mobile-drawer${isMobileMenuOpen ? ' is-open' : ''}`}
        aria-label="Mobile navigation menu"
        aria-hidden={!isMobileMenuOpen}
      >
        <div className="store-mobile-drawer-header">
          <Link to="/" className="store-brand" onClick={closeMobileMenu}>
            <div className="store-brand-badge">
              <img src={mobifysLogo} alt="Mobifys logo" />
            </div>

            <span className="store-brand-name">
              mobifys<span className="store-brand-dot">.</span>
            </span>
          </Link>

          <button
            type="button"
            className="store-mobile-drawer-close"
            onClick={closeMobileMenu}
            aria-label="Close navigation menu"
          >
            <X size={19} />
          </button>
        </div>

        <div className="store-mobile-drawer-body">
          {/* User / Delivery Section */}
          {user ? (
            <Link
              to="/profile"
              className="store-mobile-user-card"
              onClick={closeMobileMenu}
            >
              {user.profileImage ? (
                <img
                  src={user.profileImage}
                  alt=""
                  className="store-mobile-user-avatar"
                />
              ) : (
                <span className="store-mobile-user-avatar">{initials}</span>
              )}
              <div className="store-mobile-user-copy">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <ChevronRight size={16} className="store-mobile-chevron" />
            </Link>
          ) : (
            <div className="store-mobile-auth-actions">
              <Link
                to="/login"
                className="store-mobile-auth-btn is-primary"
                onClick={closeMobileMenu}
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="store-mobile-auth-btn"
                onClick={closeMobileMenu}
              >
                Sign Up
              </Link>
            </div>
          )}

          <Link
            to={user ? '/profile/addresses' : '/login'}
            className="store-mobile-deliver-link"
            onClick={closeMobileMenu}
          >
            <MapPin size={16} color="#ff5722" />
            <div>
              <div className="store-mobile-deliver-label">DELIVER TO</div>
              <div className="store-mobile-deliver-city">
                {displayedAddress
                  ? `${displayedAddress.city} · ${displayedAddress.pin}`
                  : user
                    ? 'Add delivery address'
                    : 'Set delivery location'}
              </div>
            </div>
            <ChevronRight size={15} className="store-mobile-chevron" />
          </Link>

          {/* Shop Categories */}
          <div className="store-mobile-section">
            <div className="store-mobile-section-title">Shop Robotics</div>
            <nav className="store-mobile-nav-list" aria-label="Mobile categories">
              <Link
                to="/products"
                className={`store-mobile-nav-link${isAllHardwareActive ? ' active' : ''}`}
                onClick={handleMobileLinkClick}
              >
                <LayoutGrid size={17} />
                <span>All Hardware</span>
              </Link>

              {subnavCategories.map((category) => {
                const isCategoryActive = activeCategorySlugs.includes(category.slug);
                return (
                  <Link
                    key={category._id}
                    to={`/products?category=${encodeURIComponent(category.slug)}`}
                    className={`store-mobile-nav-link${isCategoryActive ? ' active' : ''}`}
                    onClick={handleMobileLinkClick}
                  >
                    <span>{category.name}</span>
                    <ChevronRight size={15} className="store-mobile-chevron" />
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Account & Shopping Links */}
          <div className="store-mobile-section">
            <div className="store-mobile-section-title">
              {user ? 'My Account' : 'Shopping'}
            </div>
            <nav className="store-mobile-nav-list" aria-label="Mobile account links">
              <Link
                to="/cart"
                className="store-mobile-nav-link"
                onClick={handleMobileLinkClick}
              >
                <ShoppingCart size={17} />
                <span>Cart</span>
                {totalItems > 0 && (
                  <span className="store-mobile-badge">{totalItems}</span>
                )}
              </Link>

              <Link
                to="/profile/wishlist"
                className="store-mobile-nav-link"
                onClick={closeMobileMenu}
              >
                <Heart size={17} />
                <span>Wishlist</span>
                {wishlistCount > 0 && (
                  <span className="store-mobile-badge">{wishlistCount}</span>
                )}
              </Link>

              {user && (
                <>
                  <Link
                    to="/profile"
                    className="store-mobile-nav-link"
                    onClick={closeMobileMenu}
                  >
                    <User size={17} />
                    <span>My Profile</span>
                  </Link>
                  <Link
                    to="/profile/orders"
                    className="store-mobile-nav-link"
                    onClick={closeMobileMenu}
                  >
                    <Package size={17} />
                    <span>My Orders</span>
                  </Link>
                  <Link
                    to="/profile/wallet"
                    className="store-mobile-nav-link"
                    onClick={closeMobileMenu}
                  >
                    <Wallet size={17} />
                    <span>My Wallet</span>
                  </Link>
                  <Link
                    to="/profile/addresses"
                    className="store-mobile-nav-link"
                    onClick={closeMobileMenu}
                  >
                    <MapPin size={17} />
                    <span>Addresses</span>
                  </Link>
                  {!user?.isGoogleUser && (
                    <Link
                      to="/profile/security"
                      className="store-mobile-nav-link"
                      onClick={closeMobileMenu}
                    >
                      <ShieldCheck size={17} />
                      <span>Account Security</span>
                    </Link>
                  )}
                  <Link
                    to="/profile/referral"
                    className="store-mobile-nav-link"
                    onClick={closeMobileMenu}
                  >
                    <Gift size={17} />
                    <span>Refer &amp; Earn</span>
                  </Link>
                </>
              )}
            </nav>
          </div>

          {/* Support & Info */}
          <div className="store-mobile-section">
            <div className="store-mobile-section-title">More</div>
            <nav className="store-mobile-nav-list" aria-label="Mobile info links">
              <NavLink
                to="/contact"
                className={({ isActive }) =>
                  `store-mobile-nav-link${isActive ? ' active' : ''}`
                }
                onClick={closeMobileMenu}
              >
                <Headset size={17} />
                <span>Contact</span>
              </NavLink>
              <NavLink
                to="/about"
                className={({ isActive }) =>
                  `store-mobile-nav-link${isActive ? ' active' : ''}`
                }
                onClick={closeMobileMenu}
              >
                <span>About Us</span>
              </NavLink>
            </nav>
          </div>
        </div>

        {user && (
          <div className="store-mobile-drawer-footer">
            <button
              type="button"
              className="store-mobile-signout-btn"
              onClick={() => {
                setIsMobileMenuOpen(false);
                setIsLogoutModalOpen(true);
              }}
            >
              <LogOut size={17} />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Logout Modal */}
      {isLogoutModalOpen && (
        <div
          className="account-logout-backdrop"
          onClick={(event) => {
            if (
              event.target === event.currentTarget &&
              !isLoggingOut
            ) {
              setIsLogoutModalOpen(false);
            }
          }}
        >
          <div
            className="account-logout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-logout-title"
            aria-describedby="account-logout-description"
          >
            <div className="account-logout-icon">
              <LogOut size={23} />
            </div>

            <h2 id="account-logout-title">Sign out?</h2>

            <p id="account-logout-description">
              Are you sure you want to sign out?
            </p>

            <div className="account-logout-actions">
              <button
                type="button"
                className="account-logout-cancel"
                onClick={() => setIsLogoutModalOpen(false)}
                disabled={isLoggingOut}
              >
                Cancel
              </button>

              <button
                type="button"
                className="account-logout-confirm"
                onClick={handleLogout}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="store-main">
        <Suspense fallback={<OrbitLoader fullPage delayMs={200} />}>
          <Outlet />
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="store-footer">
        <div className="store-footer-grid">
          <div>
            <div className="store-brand">
              <div className="store-brand-badge">
                <img src={mobifysLogo} alt="Mobifys logo" />
              </div>

              <span
                className="store-brand-name"
                style={{ color: '#ffffff' }}
              >
                mobifys<span className="store-brand-dot">.</span>
              </span>
            </div>

            <p className="footer-tagline">
              Smart robots for a smarter future. India's premier
              robotics marketplace delivering engineering excellence.
            </p>
          </div>

          <div>
            <h4 className="footer-col-title">EXPLORE</h4>

            <ul className="footer-links-list">
              <li>
                <Link to="/products" onClick={scrollViewportToTop}>All Robotics</Link>
              </li>
              <li>
                <Link to="/products?category=humanoids" onClick={scrollViewportToTop}>Humanoid &amp; Quadruped</Link>
              </li>
              <li>
                <Link to="/products?category=vacuums" onClick={scrollViewportToTop}>Cleaning Vacuums</Link>
              </li>
              <li>
                <Link to="/products?category=ai-toys" onClick={scrollViewportToTop}>AI Desktop Pets</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="footer-col-title">CONTACT</h4>

            <ul className="footer-links-list">
              <li>
                <Mail size={14} color="#ff5722" />
                <Link to="/contact">support@mobifys.in</Link>
              </li>

              <li>
                <Clock size={14} color="#ff5722" />
                Mon-Sat 9AM-8PM IST
              </li>

              <li>
                <MapPin size={14} color="#ff5722" />
                Cochin, Kerala, India
              </li>
            </ul>
          </div>
        </div>

        <div className="store-footer-bottom">
          <div>© 2026 mobifys. All rights reserved.</div>

          <div className="footer-legal-links">
            <Link to="/privacy-policy">Privacy Policy</Link>
            <span aria-hidden="true">•</span>
            <Link to="/terms">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
