// User Layout: storefront shell orchestrator with header, drawer, logout modal, and footer

import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { invalidateApiCache, readCachedApi, swrGet } from '@/utils/apiCache';
import { useLiveCatalogRefresh } from '@/hooks/useLiveCatalogRefresh';
import { logoutUserState } from '@/redux/slices/authSlice';
import { setCartData } from '@/redux/slices/cartSlice';
import TimelessLoader from '@/components/common/TimelessLoader';
import StorefrontHeader from './blocks/StorefrontHeader';
import MobileNavDrawer from './blocks/MobileNavDrawer';
import UserLogoutModal from './blocks/UserLogoutModal';
import StorefrontFooter from './blocks/StorefrontFooter';
import '@/styles/components/user/layout/UserLayout.css';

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
  const { user } = useSelector((state) => state.auth);
  const { totalItems = 0 } = useSelector((state) => state.cart);
  const wishlistCount = user?.wishlist?.length || 0;

  const [defaultAddress, setDefaultAddress] = useState(null);
  const [subnavCategories, setSubnavCategories] = useState(() => {
    const cached = readCachedApi('/user/categories');
    return Array.isArray(cached?.categories) ? cached.categories : [];
  });
  const location = useLocation();
  const normalizedPath = location.pathname.replace(/\/+$/, '');

  // Per-route document title (product detail pages override with the
  // product name in their own effect).
  useEffect(() => {
    if (/^\/products\/[^/]+$/.test(normalizedPath)) return;
    const titles = [
      ['/products', 'Shop Robotics & Hardware'],
      ['/cart', 'Your Cart'],
      ['/checkout', 'Checkout'],
      ['/login', 'Sign In'],
      ['/signup', 'Create Account'],
      ['/profile', 'My Account'],
      ['/contact', 'Contact'],
      ['/about', 'About Mobifys'],
      ['/privacy-policy', 'Privacy Policy'],
      ['/terms', 'Terms of Service'],
    ];
    const match = titles.find(([prefix]) => normalizedPath.startsWith(prefix));
    document.title = match ? `${match[1]} | Mobifys` : 'Mobifys â€” Robotics & Hardware Store';
  }, [normalizedPath]);
  const showSubnav = !AUTH_SUBNAV_HIDDEN_PATHS.has(normalizedPath);
  const catalogSearchParams =
    location.pathname === '/products' ? new URLSearchParams(location.search) : null;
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
    if (query) params.set('search', query);
    else params.delete('search');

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

  const fetchLiveCart = useCallback(
    async ({ silent = false } = {}) => {
      if (!user?._id) return;
      try {
        const { data } = await axiosInstance.get('/user/cart');
        if (data?.cart) dispatch(setCartData(data.cart));
      } catch (err) {
        if (!silent && !err?.isBlockedLogout) toast.error('Could not load your cart');
      }
    },
    [user?._id, dispatch]
  );

  // --- Data & Listener Effects ---
  useEffect(() => {
    if (!user?._id) {
      dispatch(setCartData({ items: [] }));
      return undefined;
    }

    let active = true;
    const loadInitialCart = async () => {
      try {
        const { data } = await axiosInstance.get('/user/cart');
        if (active && data?.cart) dispatch(setCartData(data.cart));
      } catch (err) {
        if (active && !err?.isBlockedLogout) toast.error('Could not load your cart');
      }
    };

    loadInitialCart();
    return () => {
      active = false;
    };
  }, [user?._id, dispatch]);

  useLiveCatalogRefresh(() => {
    fetchLiveCart({ silent: true });
    window.dispatchEvent(new Event('categories-updated'));
  });

  useEffect(() => {
    if (!user?._id) return undefined;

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
          if (!err?.isBlockedLogout) toast.error('Could not load your delivery address');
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
    const fetchStorefrontCategories = async (force = false) => {
      try {
        if (force) invalidateApiCache('/user/categories');
        const { data } = await swrGet('/user/categories', undefined, {
          ttlMs: 60000,
          force,
          onRevalidate: (freshData) => {
            if (active && Array.isArray(freshData?.categories)) {
              setSubnavCategories(freshData.categories);
            }
          },
        });
        if (active && Array.isArray(data?.categories)) {
          setSubnavCategories(data.categories);
        }
      } catch {
        // Keep existing categories if request fails
      }
    };

    const handleCategoriesUpdated = () => fetchStorefrontCategories(true);

    fetchStorefrontCategories(false);
    window.addEventListener('categories-updated', handleCategoriesUpdated);
    return () => {
      active = false;
      window.removeEventListener('categories-updated', handleCategoriesUpdated);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timerId = window.setTimeout(() => {
      swrGet('/products', { params: { limit: 15 } }, { ttlMs: 60000 })
        .then(({ data }) => {
          if (!active || !Array.isArray(data?.products)) return;
          const names = data.products
            .map((p) => String(p?.name || '').trim())
            .filter(Boolean);
          if (names.length > 0) setSearchProductNames(names);
        })
        .catch(() => {});
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timerId);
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
        const word = searchProductNames[prev.index % searchProductNames.length] || '';
        if (!prev.deleting) {
          if (prev.subIndex < word.length) return { ...prev, subIndex: prev.subIndex + 1 };
          return { ...prev, deleting: true };
        }
        if (prev.subIndex > 0) return { ...prev, subIndex: prev.subIndex - 1 };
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
    if (!isAccountMenuOpen && !isLogoutModalOpen) return undefined;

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
        if (isLogoutModalOpen) setIsLogoutModalOpen(false);
        else {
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
    if (!isMobileMenuOpen) return undefined;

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

    window.addEventListener('open-user-logout-confirmation', openLogoutConfirmation);
    return () => {
      window.removeEventListener('open-user-logout-confirmation', openLogoutConfirmation);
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

  const closeAccountMenu = () => setIsAccountMenuOpen(false);
  const closeMobileMenu = () => setIsMobileMenuOpen(false);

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

  return (
    <div className="store-shell">
      <StorefrontHeader
        user={user}
        initials={initials}
        totalItems={totalItems}
        wishlistCount={wishlistCount}
        displayedAddress={displayedAddress}
        showSubnav={showSubnav}
        subnavCategories={subnavCategories}
        activeCategorySlugs={activeCategorySlugs}
        isAllHardwareActive={isAllHardwareActive}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchProductNames={searchProductNames}
        isSearchFocused={isSearchFocused}
        setIsSearchFocused={setIsSearchFocused}
        typedState={typedState}
        handleSearch={handleSearch}
        handleClearSearch={handleClearSearch}
        scrollViewportToTop={scrollViewportToTop}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        mobileMenuTriggerRef={mobileMenuTriggerRef}
        isAccountMenuOpen={isAccountMenuOpen}
        setIsAccountMenuOpen={setIsAccountMenuOpen}
        accountMenuRef={accountMenuRef}
        accountMenuTriggerRef={accountMenuTriggerRef}
        closeAccountMenu={closeAccountMenu}
        handleCopyReferralCode={handleCopyReferralCode}
        onOpenLogoutModal={() => {
          setIsAccountMenuOpen(false);
          setIsLogoutModalOpen(true);
        }}
      />

      <MobileNavDrawer
        isOpen={isMobileMenuOpen}
        closeMobileMenu={closeMobileMenu}
        handleMobileLinkClick={handleMobileLinkClick}
        user={user}
        initials={initials}
        displayedAddress={displayedAddress}
        subnavCategories={subnavCategories}
        activeCategorySlugs={activeCategorySlugs}
        isAllHardwareActive={isAllHardwareActive}
        totalItems={totalItems}
        wishlistCount={wishlistCount}
        onOpenLogoutModal={() => {
          setIsMobileMenuOpen(false);
          setIsLogoutModalOpen(true);
        }}
      />

      <UserLogoutModal
        isOpen={isLogoutModalOpen}
        isLoggingOut={isLoggingOut}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={handleLogout}
      />

      <main className="store-main">
        <Suspense fallback={<TimelessLoader fullPage delayMs={200} />}>
          <Outlet />
        </Suspense>
      </main>

      <StorefrontFooter scrollViewportToTop={scrollViewportToTop} />
    </div>
  );
}
