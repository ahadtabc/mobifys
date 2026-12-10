// header subtitle, styling, and navigation links based on whether the viewer

import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, FileText } from 'lucide-react';
import '@/styles/infoPages.css';

// --- Config / Constants (Terms Content) ---
const USER_TERMS = [
  {
    title: 'Account Eligibility & Security',
    paragraphs: [
      'By creating an account or placing an order on Mobifys, you confirm that your registration details are accurate and that you are legally permitted to enter into binding transactions in India.',
    ],
    bullets: [
      'You are responsible for maintaining the confidentiality of your password and OTP verification codes.',
      'Mobifys reserves the right to restrict or suspend accounts involved in fraudulent orders or policy abuse.',
    ],
  },
  {
    title: 'Catalog Pricing, Stock & Orders',
    bullets: [
      'All prices are listed in Indian Rupees (INR). Promotional sale prices and cart quantity limits apply per product policy.',
      'Orders are subject to inventory availability and address serviceability at the time of dispatch.',
    ],
  },
  {
    title: 'Shipping, Returns & Hardware Warranty',
    paragraphs: [
      'Autonomous robotics hardware must be operated in accordance with manufacturer safety manuals. Eligible returns and replacements must include original packaging, serial identifiers, and accessories.',
    ],
  },
  {
    title: 'Governing Law & Support',
    paragraphs: [
      'These terms are governed by the laws of India, with jurisdiction in Cochin, Kerala. For disputes or order assistance, contact support@mobifys.in.',
    ],
  },
];

const ADMIN_TERMS = [
  {
    title: 'Authorized Console Access',
    paragraphs: [
      'Access to the Mobifys Admin Console is restricted exclusively to authorized administrators and operational staff.',
    ],
    bullets: [
      'Never share administrator credentials, session cookies, or OTP codes with unauthorized individuals.',
      'Sign out of shared workstations and rotate passwords promptly whenever suspicious activity is suspected.',
    ],
  },
  {
    title: 'Catalog & Inventory Accuracy',
    bullets: [
      'Administrators are responsible for ensuring product SKUs, pricing (MRP and sale price), stock counts, and category listings remain accurate and compliant.',
      'Soft-deleted categories and unlisted products must not be misrepresented on storefront promotions.',
    ],
  },
  {
    title: 'User Moderation & Fair Governance',
    paragraphs: [
      'Account blocking, unblocking, and order or return overrides must follow verified internal review procedures and respect customer privacy obligations.',
    ],
  },
  {
    title: 'Compliance & Updates',
    paragraphs: [
      'Mobifys may update these administrative terms as platform modules expand. Continued console use constitutes acceptance of the active policies.',
    ],
  },
];

export default function TermsPage({ audience = 'user' }) {
  // --- Component State & Hooks ---
  const isAdmin = audience === 'admin';
  const { admin } = useSelector((state) => state.auth);
  const sections = isAdmin ? ADMIN_TERMS : USER_TERMS;

  const backTarget = isAdmin ? (admin ? '/admin/dashboard' : '/admin/login') : '/';
  const backLabel = isAdmin ? (admin ? 'Back to Console' : 'Back to Admin Sign In') : 'Back to Store';
  const privacyTarget = isAdmin ? '/admin/privacy-policy' : '/privacy-policy';

  // --- UI Render (JSX) ---
  return (
    <div className={`store-info-page ${isAdmin ? 'is-admin-legal' : ''}`}>
      <div className="legal-header-bar">
        <div>
          <span className="info-eyebrow" style={{ marginBottom: '8px' }}>
            <FileText size={12} /> {isAdmin ? 'ADMIN CONSOLE TERMS' : 'MOBIFYS STOREFRONT'}
          </span>
          <h1>Terms of Service</h1>
          <p className="legal-header-sub">
            {isAdmin
              ? 'Operational responsibilities and usage terms for Mobifys Console administrators.'
              : 'Terms governing purchases, accounts, and use of the Mobifys robotics marketplace.'}{' '}
            • Effective November 2026
          </p>
        </div>

        <Link to={backTarget} className="legal-back-link">
          <ArrowLeft size={14} /> {backLabel}
        </Link>
      </div>

      <div className="legal-sections-list">
        {sections.map((section, index) => (
          <section key={section.title} className="legal-section-card">
            <div className="legal-section-head">
              <span className="legal-section-num">0{index + 1}</span>
              <h2>{section.title}</h2>
            </div>
            {section.paragraphs?.map((text) => (
              <p key={text}>{text}</p>
            ))}
            {section.bullets && (
              <ul>
                {section.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      <div className="legal-cross-links">
        <span>Mobifys Robotics Marketplace • Cochin, Kerala</span>
        <Link to={privacyTarget}>Read Privacy Policy →</Link>
      </div>
    </div>
  );
}
