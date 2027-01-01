import { ShieldCheck } from 'lucide-react';
import '@/styles/components/common/VerifiedBadge.css';

/**
 * Compact badge indicating an account verified via standard email/password sign-up.
 */
export default function VerifiedBadge() {
  return (
    <span className="account-verified-badge" title="Verified account">
      <ShieldCheck size={12} aria-hidden="true" />
      Verified
    </span>
  );
}
