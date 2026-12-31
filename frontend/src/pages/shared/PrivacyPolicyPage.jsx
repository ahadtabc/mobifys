// PrivacyPolicyPage: Mobifys storefront & admin console privacy policy

import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, CheckCircle2, Shield } from 'lucide-react';
import '@/styles/infoPages.css';

// --- Config / Constants (Policy Content) ---
const USER_SECTIONS = [
  {
    title: 'Information We Collect',
    paragraphs: [
      'When you create a Mobifys account, browse our robotics storefront, or place an order, we collect only the details needed to deliver your hardware and support your account.',
    ],
    bullets: [
      'Identity & contact details: full name, verified email address, mobile number, and optional profile photo.',
      'Delivery information: saved shipping addresses, PIN codes, and recipient contact details.',
      'Orders, payments & wallet: purchase history, Razorpay payment references, Mobifys Wallet balance/recharges, return requests, and referral activity.',
      'Reviews & media: ratings, review comments, and optional product photos you upload.',
    ],
  },
  {
    title: 'How We Use Your Data',
    bullets: [
      'Authenticate your account via password, one-time verification codes (OTP), or Google Sign-In.',
      'Process orders, Razorpay transactions, wallet credits, insured robotics shipping, and return or refund requests.',
      'Send essential security alerts, OTP verifications, and real-time order status updates.',
    ],
  },
  {
    title: 'Payments, Security & Retention',
    paragraphs: [
      'Online payments and wallet recharges are processed securely through Razorpay; Mobifys does not store your card, UPI, or banking credentials.',
      'Sessions use HTTP-only cookies and rotated refresh tokens. Passwords are stored exclusively as salted cryptographic hashes.',
      'If you deactivate your account, your orders, reviews, wallet, and referrals are hidden and can be recovered within 30 days through support.',
    ],
  },
  {
    title: 'Your Controls & Privacy Requests',
    paragraphs: [
      'You can update your profile details, manage saved addresses, or request account deactivation directly from your Account settings.',
      'For data access, correction, or recovery inquiries, contact our privacy desk at support@mobifys.in or visit our Contact page.',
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
            • Effective December 2026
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
              <ul className="legal-bullet-list">
                {section.bullets.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={14} className="legal-bullet-icon" />
                    <span>{item}</span>
                  </li>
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
