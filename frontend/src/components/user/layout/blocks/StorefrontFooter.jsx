// Storefront Footer: Variant 02 clean obsidian 4-column architecture with legal & payment rail

import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin } from 'lucide-react';
import MobifysLogo from '@/components/common/MobifysLogo';

const PAYMENT_METHODS = ['UPI', 'Cards', 'Wallet', 'NetBanking'];

export default function StorefrontFooter({ scrollViewportToTop }) {
  return (
    <footer className="store-footer">
      <div className="store-footer-grid">
        <div className="footer-brand-col">
          <div className="store-brand">
            <div className="store-brand-badge">
              <MobifysLogo surface="dark" />
            </div>

            <span className="store-brand-name" style={{ color: '#ffffff' }}>
              mobifys<span className="store-brand-dot">.</span>
            </span>
          </div>

          <p className="footer-tagline">
            Smart robots for a smarter future. India&apos;s premier robotics
            marketplace delivering engineering excellence.
          </p>
        </div>

        <nav className="footer-nav-col" aria-label="Explore robotics">
          <h4 className="footer-col-title">EXPLORE</h4>

          <ul className="footer-links-list">
            <li>
              <Link to="/products" onClick={scrollViewportToTop}>
                All Robotics
              </Link>
            </li>
            <li>
              <Link to="/products?category=humanoids" onClick={scrollViewportToTop}>
                Humanoid &amp; Quadruped
              </Link>
            </li>
            <li>
              <Link to="/products?category=vacuums" onClick={scrollViewportToTop}>
                Cleaning Vacuums
              </Link>
            </li>
            <li>
              <Link to="/products?category=ai-toys" onClick={scrollViewportToTop}>
                AI Desktop Pets
              </Link>
            </li>
          </ul>
        </nav>

        <nav className="footer-nav-col" aria-label="Customer links">
          <h4 className="footer-col-title">CUSTOMER</h4>

          <ul className="footer-links-list">
            <li>
              <Link to="/profile/orders" onClick={scrollViewportToTop}>
                My Orders
              </Link>
            </li>
            <li>
              <Link to="/profile/wallet" onClick={scrollViewportToTop}>
                Mobifys Wallet
              </Link>
            </li>
            <li>
              <Link to="/profile/referral" onClick={scrollViewportToTop}>
                Refer &amp; Earn
              </Link>
            </li>
            <li>
              <Link to="/about" onClick={scrollViewportToTop}>
                About Mobifys
              </Link>
            </li>
          </ul>
        </nav>

        <div className="footer-contact-col">
          <h4 className="footer-col-title">CONTACT</h4>

          <ul className="footer-links-list">
            <li>
              <Mail size={14} color="#ff5722" aria-hidden="true" />
              <Link to="/contact" onClick={scrollViewportToTop}>
                support@mobifys.in
              </Link>
            </li>

            <li>
              <Clock size={14} color="#ff5722" aria-hidden="true" />
              <span>Mon-Sat 9AM-8PM IST</span>
            </li>

            <li>
              <MapPin size={14} color="#ff5722" aria-hidden="true" />
              <span>Cochin, Kerala, India</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="store-footer-bottom-bar">
        <div className="store-footer-bottom">
          <div className="footer-legal-group">
            <div className="footer-copyright">© 2027 mobifys. All rights reserved.</div>

            <span className="footer-legal-sep" aria-hidden="true">
              •
            </span>

            <nav className="footer-legal-links" aria-label="Legal navigation">
              <Link to="/privacy-policy" onClick={scrollViewportToTop}>
                Privacy Policy
              </Link>
              <span className="footer-legal-sep" aria-hidden="true">
                •
              </span>
              <Link to="/terms" onClick={scrollViewportToTop}>
                Terms
              </Link>
            </nav>
          </div>

          <div className="payment-badges" aria-label="Supported payment methods">
            {PAYMENT_METHODS.map((method) => (
              <span key={method} className="footer-payment-chip">
                {method}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
