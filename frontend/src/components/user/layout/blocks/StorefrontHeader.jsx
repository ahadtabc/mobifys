// Storefront Header: top bar (brand, animated search, delivery address, account menu, cart) & category subnav

import { Link, NavLink } from 'react-router-dom';
import {
  ChevronDown,
  Copy,
  Gift,
  Headset,
  Heart,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShoppingCart,
  User,
  Wallet,
  X,
} from 'lucide-react';
import MobifysLogo from '@/components/common/MobifysLogo';
import GoogleBadge from '@/components/common/GoogleBadge';
import VerifiedBadge from '@/components/common/VerifiedBadge';
import { prefetchCatalog, prefetchRouteChunk } from '@/utils/prefetch';

export default function StorefrontHeader({
  user,
  initials,
  totalItems,
  wishlistCount,
  displayedAddress,
  showSubnav,
  subnavCategories,
  activeCategorySlugs,
  isAllHardwareActive,
  searchQuery,
  setSearchQuery,
  searchProductNames,
  isSearchFocused,
  setIsSearchFocused,
  typedState,
  handleSearch,
  handleClearSearch,
  scrollViewportToTop,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  mobileMenuTriggerRef,
  isAccountMenuOpen,
  setIsAccountMenuOpen,
  accountMenuRef,
  accountMenuTriggerRef,
  closeAccountMenu,
  handleCopyReferralCode,
  onOpenLogoutModal,
}) {
  const renderAnimatedPlaceholder = () => {
    const currentWord =
      searchProductNames[typedState.index % searchProductNames.length] || '';
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    return reducedMotion ? currentWord : currentWord.slice(0, typedState.subIndex);
  };

  return (
    <header className="store-header">
      <div className="store-topbar">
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
              <MobifysLogo />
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
              <span className="store-search-typed">{renderAnimatedPlaceholder()}</span>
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

          <button type="submit" className="store-search-btn" aria-label="Search">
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

          <span className="store-header-divider" aria-hidden="true" />

          <div className="store-header-actions">
            <Link
              to="/profile/wishlist"
              className="header-icon-btn header-wishlist-btn"
              title="Wishlist"
              aria-label={
                wishlistCount > 0 ? `Wishlist, ${wishlistCount} items` : 'Wishlist'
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
                  onClick={() => setIsAccountMenuOpen((isOpen) => !isOpen)}
                >
                  {user.profileImage ? (
                    <img
                      src={user.profileImage}
                      alt=""
                      className="account-pill-avatar"
                    />
                  ) : (
                    <span className="account-pill-avatar">{initials}</span>
                  )}

                  <span className="account-pill-name">{user.name}</span>

                  <ChevronDown
                    className={`account-pill-chevron${isAccountMenuOpen ? ' is-open' : ''}`}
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
                      <path d="M 0 11 L 12 1 L 24 11 V 12.5 H 0 Z" fill="#ffffff" />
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
                        <span className="account-menu-avatar">{initials}</span>
                      )}

                      <div className="account-menu-identity-copy">
                        <div className="account-menu-name-row">
                          <strong>{user.name}</strong>
                          {user.isGoogleUser ? <GoogleBadge /> : <VerifiedBadge />}
                        </div>
                        <span>{user.email}</span>
                      </div>
                    </div>

                    <nav className="account-menu-links" aria-label="Account options">
                      <Link to="/profile" onClick={closeAccountMenu}>
                        <User size={19} />
                        <span>My Profile</span>
                      </Link>

                      <Link to="/profile/orders" onClick={closeAccountMenu}>
                        <Package size={19} />
                        <span>My Orders</span>
                      </Link>

                      <Link to="/profile/wallet" onClick={closeAccountMenu}>
                        <Wallet size={19} />
                        <span>My Wallet</span>

                        <strong className="account-menu-value">
                          ₹{(user.walletBalance || 0).toLocaleString('en-IN')}.00
                        </strong>
                      </Link>

                      <div className="account-menu-referral-option">
                        <Link to="/profile/referral" onClick={closeAccountMenu}>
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

                      <Link to="/contact" onClick={closeAccountMenu}>
                        <Headset size={19} />
                        <span>Support</span>
                      </Link>
                    </nav>

                    <div className="account-menu-footer">
                      <button type="button" onClick={onOpenLogoutModal}>
                        <LogOut size={18} />
                        Sign Out
                      </button>
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <Link to="/login" className="btn-account-pill btn-account-login">
                <User size={15} />
                <span>Login</span>
              </Link>
            )}

            <Link
              to="/cart"
              className="header-icon-btn header-cart-btn"
              title="Shopping Cart"
              onMouseEnter={() => prefetchRouteChunk('cart')}
              onClick={scrollViewportToTop}
              aria-label={
                totalItems > 0 ? `Cart, ${totalItems} items` : 'Shopping Cart'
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

      {showSubnav && (
        <nav className="store-subnav" aria-label="Store categories">
          <div className="store-subnav-inner">
            <div className="subnav-left">
              <Link
                to="/products"
                className={`categories-pill${isAllHardwareActive ? ' active' : ''}`}
                onMouseEnter={() => prefetchCatalog('')}
                onClick={scrollViewportToTop}
              >
                <LayoutGrid size={14} />
                <span>All Hardware</span>
              </Link>

              <span className="subnav-divider" aria-hidden="true" />

              {subnavCategories.map((category) => {
                const isCategoryActive = activeCategorySlugs.includes(category.slug);
                return (
                  <Link
                    key={category._id}
                    to={`/products?category=${encodeURIComponent(category.slug)}`}
                    className={`subnav-link${isCategoryActive ? ' active' : ''}`}
                    onMouseEnter={() => prefetchCatalog(category.slug)}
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
                className={({ isActive }) => `subnav-link${isActive ? ' active' : ''}`}
              >
                <Headset size={14} />
                <span>Contact</span>
              </NavLink>

              <NavLink
                to="/about"
                className={({ isActive }) => `subnav-link${isActive ? ' active' : ''}`}
              >
                About Us
              </NavLink>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
