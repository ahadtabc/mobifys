// Mobile Navigation Drawer: slide-out navigation menu for smaller screens

import { Link, NavLink } from 'react-router-dom';
import {
  ChevronRight,
  Gift,
  Headset,
  Heart,
  LayoutGrid,
  LogOut,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingCart,
  User,
  Wallet,
  X,
} from 'lucide-react';
import MobifysLogo from '@/components/common/MobifysLogo';

export default function MobileNavDrawer({
  isOpen,
  closeMobileMenu,
  handleMobileLinkClick,
  user,
  initials,
  displayedAddress,
  subnavCategories,
  activeCategorySlugs,
  isAllHardwareActive,
  totalItems,
  wishlistCount,
  onOpenLogoutModal,
}) {
  return (
    <>
      {isOpen && (
        <div
          className="store-mobile-backdrop"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      <aside
        id="store-mobile-drawer"
        className={`store-mobile-drawer${isOpen ? ' is-open' : ''}`}
        aria-label="Mobile navigation menu"
        aria-hidden={!isOpen}
      >
        <div className="store-mobile-drawer-header">
          <Link to="/" className="store-brand" onClick={closeMobileMenu}>
            <div className="store-brand-badge">
              <MobifysLogo />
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
              onClick={onOpenLogoutModal}
            >
              <LogOut size={17} />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
