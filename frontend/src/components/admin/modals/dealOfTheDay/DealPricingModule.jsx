// Deal Module 02: Pricing, Discount Slider, Countdown Schedule & Display Order

import { Clock } from 'lucide-react';
import MobifysDatePicker from '@/components/common/MobifysDatePicker';

const DURATION_PRESETS = [
  { label: '+6h', hours: 6 },
  { label: '+12h', hours: 12 },
  { label: '+24h', hours: 24 },
  { label: '+48h', hours: 48 },
  { label: '+7 Days', hours: 168 },
];

export default function DealPricingModule({
  form,
  setForm,
  activeRegularPrice,
  potentialSavings,
  activePresetHours,
  setActivePresetHours,
  handleDealPriceChange,
  handleDiscountChange,
  applyDurationPreset,
}) {
  return (
    <section className="deal-bento-card">
      <div className="deal-bento-card-head">
        <div className="deal-bento-step">
          <span className="deal-bento-num">02</span>
          <Clock size={15} />
          <h3>Pricing &amp; Countdown</h3>
        </div>
        {activeRegularPrice > 0 && (
          <span className="deal-mrp-pill">
            MRP ₹{activeRegularPrice.toLocaleString('en-IN')}
          </span>
        )}
      </div>

      <div className="deal-bento-card-body">
        <div className="deal-form-grid">
          <div className="deal-field">
            <label htmlFor="deal-price">Deal Price (₹)</label>
            <input
              id="deal-price"
              type="number"
              min={1}
              value={form.dealPrice}
              onChange={(e) => handleDealPriceChange(e.target.value)}
              required
            />
          </div>

          <div className="deal-field">
            <label htmlFor="deal-discount">Discount (% OFF)</label>
            <input
              id="deal-discount"
              type="number"
              min={0}
              max={95}
              value={form.discountPercentage}
              onChange={(e) => handleDiscountChange(e.target.value)}
            />
          </div>
        </div>

        <div className="deal-slider-box">
          <div className="deal-slider-head">
            <span>Quick Discount Slider</span>
            <strong>
              {form.discountPercentage || 0}% OFF
              {potentialSavings > 0
                ? ` • Save ₹${potentialSavings.toLocaleString('en-IN')}`
                : ''}
            </strong>
          </div>
          <input
            type="range"
            min={0}
            max={85}
            aria-label="Quick discount percentage slider"
            value={Math.min(85, Math.max(0, Number(form.discountPercentage || 0)))}
            onChange={(e) => handleDiscountChange(e.target.value)}
            className="deal-discount-range"
          />
        </div>

        <div className="deal-field">
          <label>Quick Countdown Duration</label>
          <div className="deal-presets-row">
            {DURATION_PRESETS.map((preset) => (
              <button
                key={preset.hours}
                type="button"
                onClick={() => applyDurationPreset(preset.hours)}
                className={`deal-preset-chip ${
                  activePresetHours === preset.hours ? 'is-active' : ''
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="deal-form-grid">
          <div className="deal-field deal-col-span-2">
            <label htmlFor="deal-starts-at">Starts At</label>
            <MobifysDatePicker
              id="deal-starts-at"
              mode="datetime"
              value={form.startsAt}
              onChange={(val) => {
                setActivePresetHours(null);
                setForm((p) => ({ ...p, startsAt: val }));
              }}
              placeholder="Select start date & time"
              variant="field"
              ariaLabel="Deal starts at"
            />
          </div>

          <div className="deal-field deal-col-span-2">
            <label htmlFor="deal-ends-at">Countdown Ends At</label>
            <MobifysDatePicker
              id="deal-ends-at"
              mode="datetime"
              value={form.endsAt}
              onChange={(val) => {
                setActivePresetHours(null);
                setForm((p) => ({ ...p, endsAt: val }));
              }}
              placeholder="Select end date & time"
              variant="field"
              required
              ariaLabel="Deal countdown ends at"
            />
          </div>

          <div className="deal-field">
            <label htmlFor="deal-sort-order">Display Order</label>
            <input
              id="deal-sort-order"
              type="number"
              value={form.sortOrder}
              onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
            />
          </div>

          <div className="deal-field" style={{ justifyContent: 'flex-end' }}>
            <label
              className="deal-toggle-row"
              style={{ cursor: 'pointer', textTransform: 'none', letterSpacing: 0 }}
            >
              <div className="deal-toggle-copy">
                <strong>Active</strong>
                <span>Show live</span>
              </div>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                style={{ width: 16, height: 16, accentColor: '#ff5722' }}
              />
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}
