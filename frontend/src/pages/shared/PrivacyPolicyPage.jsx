// policy sections, styling, and navigation links depending on whether it is

import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, Shield } from 'lucide-react';
import '@/styles/infoPages.css';

// --- Config / Constants (Policy Content) ---
const USER_SECTIONS = [
  {
    title: 'Information We Collect',
    paragraphs: [
      'When you create a Mobifys account, browse our robotics storefront, or place an order, we collect the minimum details required to deliver your hardware safely and securely.',
    ],
    bullets: [
      'Identity & contact details: full name, verified email address, mobile number, and optional profile avatar.',
      'Delivery information: saved shipping addresses, PIN codes, and delivery preferences.',
      'Order & wallet records: purchase history, return requests, referral codes, and Mobifys wallet transactions.',
    ],
  },
  {
    title: 'How We Use Your Data',
    bullets: [
      'Authenticate your account via password, one-time verification codes (OTP), or Google Sign-In.',
      'Process orders, arrange insured robotics shipping, and provide warranty or support assistance.',
      'Send essential security alerts, OTP verifications, and order status updates.',
    ],
  },
  {
    title: 'Security, Cookies & Retention',
    paragraphs: [
      'Session authentication uses HTTP-only cookies and rotated refresh tokens. Passwords are stored exclusively as salted cryptographic hashes, and uploaded media is stored securely.',
      'You may update your profile details, change your verified email, or manage saved addresses directly from your account settings at any time.',
    ],
  },
  {
    title: 'Contact & Privacy Requests',
    paragraphs: [
      'For data access, correction, or deletion inquiries, contact our privacy desk at support@mobifys.in or visit our Contact page.',
    ],
  },
];

const ADMIN_SECTIONS = [
  {
    title: 'Administrator Account & Session Data',
    paragraphs: [
      'The Mobifys Admin Console records administrator identity, role permissions, profile updates, and authenticated session metadata to safeguard storefront operations.',
    ],
    bullets: [
      'Separate scoped HTTP-only access and refresh tokens protect Admin Console sessions independently of storefront accounts.',
      'Password updates, OTP resets, and email verification actions revoke prior active admin tokens automatically.',
    ],
  },
  {
    title: 'Handling Customer Personal Information',
    bullets: [
      'Customer names, emails, phone numbers, and shipping details visible in Users and Orders modules may be accessed solely for fulfillment, support, and fraud prevention.',
      'Exporting, sharing, or using customer contact details outside authorized Mobifys operational workflows is strictly prohibited.',
    ],
  },
  {
    title: 'Catalog Media & Operational Integrity',
    paragraphs: [
      'Product images, category icons, and administrator avatars uploaded through the console are stored securely and validated for format and file size before publishing.',
    ],
  },
  {
    title: 'Security Reporting',
    paragraphs: [
      'Report suspected unauthorized console access or data exposure immediately to support@mobifys.in and rotate your administrator password from Admin Profile.',
    ],
  },
];

export default function PrivacyPolicyPage({ audience = 'user' }) {
  // --- Component State & Hooks ---
  const isAdmin = audience === 'admin';
  const { admin } = useSelector((state) => state.auth);
  const sections = isAdmin ? ADMIN_SECTIONS : USER_SECTIONS;

  const backTarget = isAdmin ? (admin ? '/admin/dashboard' : '/admin/login') : '/';
  const backLabel = isAdmin ? (admin ? 'Back to Console' : 'Back to Admin Sign In') : 'Back to Store';
  const termsTarget = isAdmin ? '/admin/terms' : '/terms';

  // --- UI Render (JSX) ---
  return (
    <div className={`store-info-page ${isAdmin ? 'is-admin-legal' : ''}`}>
      <div className="legal-header-bar">
        <div>
          <span className="info-eyebrow" style={{ marginBottom: '8px' }}>
            <Shield size={12} /> {isAdmin ? 'ADMIN CONSOLE GOVERNANCE' : 'MOBIFYS STOREFRONT'}
          </span>
          <h1>Privacy Policy</h1>
          <p className="legal-header-sub">
            {isAdmin
              ? 'Data protection and operational privacy standards for Mobifys administrators.'
              : 'How Mobifys collects, uses, and protects your personal information.'}{' '}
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
        <span>Need clarification? Reach us at support@mobifys.in</span>
        <Link to={termsTarget}>Read Terms of Service →</Link>
      </div>
    </div>
  );
}
