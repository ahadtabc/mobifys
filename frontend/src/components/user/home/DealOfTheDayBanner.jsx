// DealOfTheDayBanner: promotional banner with live countdown and deal switcher

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, ChevronLeft, ChevronRight } from 'lucide-react';
import { resolveColorHex } from '@/utils/colorSwatches';
import '@/styles/components/user/home/DealOfTheDayBanner.css';

// --- Helpers ---
const getRemainingParts = (endsAt, nowMs) => {
  if (!endsAt) {
    return { days: '00', hours: '00', minutes: '00', seconds: '00', expired: false };
  }

  const targetMs = new Date(endsAt).getTime();
  const diffMs = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diffMs / 1000);

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hasDays: days > 0,
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    expired: diffMs <= 0,
  };
};

export default function DealOfTheDayBanner({
  deals = [],
  isPreview = false,
  compact = false,
}) {
  // --- State ---
  const [activeIndex, setActiveIndex] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [failedSrc, setFailedSrc] = useState('');

  // --- Effects ---
  useEffect(() => {
    if (!deals.length) return undefined;
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(intervalId);
  }, [deals.length]);

  if (!deals.length) return null;

  // --- Derived Data ---
  const safeIndex = ((activeIndex % deals.length) + deals.length) % deals.length;
  const deal = deals[safeIndex];
  const product = deal.product || {};
  const variant =
    deal.variantId && typeof deal.variantId === 'object' ? deal.variantId : null;

  const variantColor = deal.variantColor?.trim() || variant?.color || '';
  const variantTier = deal.variantTier?.trim() || variant?.tier || '';
  const variantHex =
    deal.variantHex?.trim() ||
    variant?.hex ||
    (variantColor ? resolveColorHex(variantColor) : '');

  const matchingColorGroup = variantColor
    ? (product.colorImages || []).find(
        (g) => String(g?.color || '').trim().toLowerCase() === variantColor.toLowerCase()
      )
    : null;

  const imageUrl =
    deal.image ||
    matchingColorGroup?.images?.[0] ||
    product.images?.[0] ||
    product.colorImages?.[0]?.images?.[0] ||
    '';
  const showImage = Boolean(imageUrl && failedSrc !== imageUrl);

  const regularPrice = Number(
    variant?.regularPrice || deal.variantRegularPrice || product.regularPrice || deal.dealPrice || 0
  );
  const dealPrice = Number(deal.dealPrice || variant?.salePrice || product.salePrice || regularPrice);
  const discountPercentage =
    deal.discountPercentage ??
    (regularPrice > dealPrice
      ? Math.round(((regularPrice - dealPrice) / regularPrice) * 100)
      : 0);

  const title = deal.headline?.trim() || product.name || 'Featured Deal';
  const description =
    deal.description?.trim() ||
    product.description?.trim() ||
    product.highlights?.[0] ||
    'Limited-time engineering spotlight offer on Mobifys.';
  const badgeText = deal.badgeText?.trim() || 'Deal of the Day';
  const ctaText = deal.ctaText?.trim() || 'Grab Deal Now';

  const variantParams = new URLSearchParams();
  if (variantColor) variantParams.set('color', variantColor);
  if (variantTier) variantParams.set('tier', variantTier);
  const variantQs = variantParams.toString();
  const basePath = product.slug || product._id ? `/products/${product.slug || product._id}` : '/products';
  const targetHref = variantQs ? `${basePath}?${variantQs}` : basePath;

  const countdown = getRemainingParts(deal.endsAt, nowMs);
  const timerItems = countdown.hasDays
    ? [
        { label: 'DAYS', value: countdown.days },
        { label: 'HRS', value: countdown.hours },
        { label: 'MIN', value: countdown.minutes },
        { label: 'SEC', value: countdown.seconds },
      ]
    : [
        { label: 'HRS', value: countdown.hours },
        { label: 'MIN', value: countdown.minutes },
        { label: 'SEC', value: countdown.seconds },
      ];

  // --- Handlers ---
  const handleStep = (delta) => {
    setActiveIndex((prev) => (prev + delta + deals.length) % deals.length);
  };

  // --- Render ---
  return (
    <section className="deal-banner-section" aria-label="Deal of the Day">
      <div className={`deal-obsidian-card ${compact ? 'is-compact' : ''}`}>
        <div className="deal-obsidian-grid">
          {/* Deal Details */}
          <div className="deal-copy-col">
            <div className="deal-top-row">
              <span className="deal-badge-pill">
                <span className="deal-pulse-dot" aria-hidden="true" />
                <span>{badgeText}</span>
              </span>

              {discountPercentage > 0 && (
                <span className="deal-discount-tag">{discountPercentage}% OFF</span>
              )}

              {(variantColor || variantTier) && (
                <span className="deal-variant-chip">
                  {variantHex && (
                    <span
                      className="deal-variant-swatch"
                      style={{ backgroundColor: variantHex }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{[variantColor, variantTier].filter(Boolean).join(' â€¢ ')}</span>
                </span>
              )}
            </div>

            <h2 className="deal-headline">{title}</h2>
            <p className="deal-description">{description}</p>

            <div className="deal-timer-price-row">
              <div className="deal-countdown-group" aria-label="Deal countdown timer">
                {timerItems.map((item, idx) => (
                  <div key={item.label} className="deal-countdown-group">
                    <div className="deal-countdown-box">
                      <div className="deal-countdown-val">{item.value}</div>
                      <div className="deal-countdown-lbl">{item.label}</div>
                    </div>
                    {idx < timerItems.length - 1 && (
                      <span className="deal-countdown-sep" aria-hidden="true">
                        :
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="deal-price-block">
                <span className="deal-sale-price">
                  â‚¹{dealPrice.toLocaleString('en-IN')}
                </span>
                {regularPrice > dealPrice && (
                  <span className="deal-mrp-price">
                    â‚¹{regularPrice.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            </div>

            <div className="deal-actions-row">
              {isPreview ? (
                <span className="deal-cta-btn">
                  {ctaText}
                  <ArrowRight size={15} />
                </span>
              ) : (
                <Link to={targetHref} className="deal-cta-btn">
                  {ctaText}
                  <ArrowRight size={15} />
                </Link>
              )}
            </div>
          </div>

          {/* Product Visual */}
          <div className="deal-visual-col">
            <div className="deal-spotlight-aura" aria-hidden="true" />
            <div className="deal-image-stage" key={deal._id || safeIndex}>
              {showImage ? (
                <img
                  src={imageUrl}
                  alt={title}
                  className="deal-product-img"
                  decoding="async"
                  fetchPriority="high"
                  onError={() => setFailedSrc(imageUrl)}
                />
              ) : (
                <div className="deal-image-fallback">
                  <Bot size={54} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Switcher Bar */}
        {deals.length > 1 && (
          <div className="deal-switch-bar">
            <div className="deal-switch-dots" role="tablist" aria-label="Switch Deal of the Day">
              {deals.map((item, idx) => (
                <button
                  key={item._id || idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`View deal ${idx + 1} of ${deals.length}`}
                  className={`deal-switch-dot ${idx === safeIndex ? 'is-active' : ''}`}
                  onClick={() => setActiveIndex(idx)}
                />
              ))}
            </div>

            <div className="deal-switch-controls">
              <span className="deal-switch-counter">
                {safeIndex + 1} / {deals.length}
              </span>
              <button
                type="button"
                onClick={() => handleStep(-1)}
                className="deal-switch-btn"
                aria-label="Previous deal"
                title="Previous deal"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                className="deal-switch-btn"
                aria-label="Next deal"
                title="Next deal"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
