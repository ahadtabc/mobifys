
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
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
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';

import axiosInstance from '@/api/axiosInstance';
import { logoutUserState } from '@/redux/slices/authSlice';
import { setCartData } from '@/redux/slices/cartSlice';

import mobifysLogo from '@/assets/mobifys-logo.png';
import './UserLayout.css';

const AUTH_SUBNAV_HIDDEN_PATHS = new Set([
  '/login',
  '/signup',
  '/verify-otp',
  '/forgot-password',
  '/forgot-password/verify-otp',
  '/reset-password',
]);

export default function UserLayout() {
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
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [searchQuery, setSearchQuery] = useState(urlSearchQuery);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearchQuery);

  if (urlSearchQuery !== prevUrlSearch) {
    setPrevUrlSearch(urlSearchQuery);
    setSearchQuery(urlSearchQuery);
  }

  const displayedAddress = user?._id ? defaultAddress : null;

  const accountMenuRef = useRef(null);
  const accountMenuTriggerRef = useRef(null);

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

  // Search products.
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
    navigate(qs ? `/products?${qs}` : '/products');
  };

  // Clear search.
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

  // Hydrate cart whenever an authenticated user is available.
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

  // Fetch default delivery address.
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

  // Fetch storefront categories.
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

  // Close account menu and logout modal.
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

  // Listen for logout confirmation requests.
  useEffect(() => {
    const openLogoutConfirmation = () => {
      setIsAccountMenuOpen(false);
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

  // Logout handler.
  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);

      await axiosInstance.post('/user/auth/logout');

      dispatch(logoutUserState());
      dispatch(setCartData({ items: [] }));

      setIsAccountMenuOpen(false);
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

  // Copy referral code.
  const handleCopyReferralCode = async () => {
    if (!user?.referralCode) return;

    try {
      await navigator.clipboard.writeText(user.referralCode);
      toast.success('Referral code copied');
    } catch {
      toast.error('Could not copy the referral code');
    }
  };

  return (
    <div className="store-shell">
      {/* HEADER */}
      <header className="store-header">
        <div className="store-topbar">
          {/* BRAND */}
          <Link to="/" className="store-brand">
            <div className="store-brand-badge">
              <img src={mobifysLogo} alt="Mobifys logo" />
            </div>

            <span className="store-brand-name">
              mobifys<span className="store-brand-dot">.</span>
            </span>
          </Link>

          {/* SEARCH BAR */}
          <form className="store-search-bar" onSubmit={handleSearch}>
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search humanoid, vacuum, pets, AI robots..."
              aria-label="Search products"
            />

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

          {/* DELIVERY AND HEADER ACTIONS */}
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
              {/* WISHLIST */}
              <Link
                to="/profile/wishlist"
                className="header-icon-btn"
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

              {/* ACCOUNT MENU */}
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
                          <strong>{user.name}</strong>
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

              {/* CART */}
              <Link
                to="/cart"
                className="header-icon-btn header-cart-btn"
                title="Shopping Cart"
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

        {/* CATEGORY NAVIGATION */}
        {showSubnav && (
          <nav className="store-subnav" aria-label="Store categories">
            <div className="store-subnav-inner">
              <div className="subnav-left">
                <Link
                  to="/products"
                  className={`categories-pill${isAllHardwareActive ? ' active' : ''}`}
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
                  Contact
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

      {/* LOGOUT CONFIRMATION MODAL */}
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

      {/* MAIN PAGE CONTENT */}
      <main className="store-main">
        <Outlet />
      </main>

      {/* FOOTER */}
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
              <li>Humanoid &amp; Quadruped</li>
              <li>Cleaning Vacuums</li>
              <li>AI Desktop Pets</li>
              <li>Flash Deals</li>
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

          <div className="payment-badges">
            <span className="payment-badge">UPI</span>
            <span className="payment-badge">RUPAY</span>
            <span className="payment-badge">VISA</span>
            <span className="payment-badge">MASTERCARD</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
