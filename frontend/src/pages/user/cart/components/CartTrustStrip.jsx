// CartTrustStrip: Floating Icon Badges (#10) order guarantees strip

import { Award, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import '@/styles/pages/user/cart/components/CartTrustStrip.css';

const CART_TRUST_ITEMS = [
  { key: 'oem', label: '100% OEM', Icon: ShieldCheck },
  { key: 'cargo', label: 'Insured Cargo', Icon: Truck },
  { key: 'swap', label: '7-Day Swap', Icon: RotateCcw },
  { key: 'warranty', label: '1-Yr Warranty', Icon: Award },
];

export default function CartTrustStrip({ className = '' }) {
  return (
    <div
      className={`cts-root cts--floating-badges ${className}`.trim()}
      aria-label="Order guarantees"
    >
      <div className="cts-list">
        {CART_TRUST_ITEMS.map(({ key, label, Icon }) => (
          <div key={key} className="cts-item">
            <span className="cts-icon" aria-hidden="true">
              <Icon size={13} />
            </span>
            <span className="cts-label">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
