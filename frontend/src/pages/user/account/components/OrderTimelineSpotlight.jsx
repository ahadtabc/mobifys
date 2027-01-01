// OrderTimelineSpotlight: 20 modern, animated, timeless order product timeline variants

import {
  Check,
  Clock,
  MapPin,
  Package,
  PackageCheck,
  RotateCcw,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  buildOrderTimelineModel,
  getTimelineVariantConfig,
} from './orderTimelineVariants';
import '@/styles/pages/user/account/components/OrderTimelineSpotlight.css';

const renderStepIcon = (step, size = 13) => {
  if (step.state === 'cancelled') return <XCircle size={size} />;
  if (step.key === 'wallet') return <Wallet size={size} />;
  if (step.state === 'returned') return <RotateCcw size={size} />;
  if (step.state === 'done') return <Check size={size} strokeWidth={2.7} />;
  if (step.key === 'packed') return <Package size={size} />;
  if (step.key === 'shipped' || step.key === 'pickup') return <Truck size={size} />;
  if (step.key === 'ofd') return <MapPin size={size} />;
  if (step.key === 'delivered') return <PackageCheck size={size} />;
  return <Clock size={size} />;
};

function ProductThumb({ item, name }) {
  if (!item?.image) {
    return (
      <div className="ots-thumb ots-thumb--fallback" aria-hidden="true">
        <Package size={20} />
      </div>
    );
  }

  return (
    <div className="ots-thumb">
      <img src={item.image} alt={name} loading="lazy" />
    </div>
  );
}

function ProductIdentity({ item, model, compact = false }) {
  const { productMeta } = model;
  return (
    <div className={`ots-product ${compact ? 'is-compact' : ''}`}>
      <ProductThumb item={item} name={productMeta.name} />
      <div className="ots-product-copy">
        <div className="ots-product-name" title={productMeta.name}>
          {productMeta.name}
        </div>
        <div className="ots-product-meta">
          <span>Qty {productMeta.qty}</span>
          {productMeta.variantLabel && <span>â€¢ {productMeta.variantLabel}</span>}
          {!compact && <span>â€¢ {productMeta.unitPrice} each</span>}
        </div>
      </div>
      <div className="ots-product-price">
        <strong className={model.isItemCancelled || model.isOrderCancelled ? 'is-struck' : ''}>
          {productMeta.lineTotal}
        </strong>
        {(model.isItemCancelled || model.isOrderCancelled) && (
          <span className="ots-cancelled-tag">Cancelled</span>
        )}
        {!model.isItemCancelled &&
          !model.isOrderCancelled &&
          ['Return Requested', 'Return Approved', 'Return Rejected', 'Returned'].includes(
            item?.status
          ) && (
            <span
              className="ots-cancelled-tag"
              style={{
                color:
                  item.status === 'Return Rejected'
                    ? '#dc2626'
                    : item.status === 'Returned'
                      ? '#059669'
                      : '#ea580c',
              }}
            >
              {item.status}
            </span>
          )}
      </div>
    </div>
  );
}

function getRailFillRatio(model) {
  const totalSteps = model.steps.length;
  if (totalSteps <= 1) return 100;
  const activeIdx = model.steps.findIndex((s) => s.state === 'active');
  if (activeIdx >= 0) {
    return Math.max(0, (activeIdx / (totalSteps - 1)) * 100);
  }
  if (model.tone === 'delivered' || model.tone === 'cancelled' || model.tone === 'returned') {
    return 100;
  }
  return 0;
}

export function KineticRailTrack({
  model,
  numbered = false,
  showHeader = true,
  headerActionSlot = null,
  onStepClick = null,
  getStepActionTitle = null,
  disabled = false,
}) {
  const totalSteps = model.steps.length;
  const completedRatio = getRailFillRatio(model);

  return (
    <div className="ots-rail-wrap">
      {showHeader && (
        <div className="ots-status-strip">
          <div className="ots-status-headline">
            <span className={`ots-status-dot tone-${model.tone}`} />
            <strong>{model.headline}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="ots-status-sub">{model.subline}</span>
            {headerActionSlot}
          </div>
        </div>
      )}

      <div
        className="ots-rail"
        style={{ '--ots-steps': totalSteps, '--ots-fill': `${completedRatio}%` }}
      >
        <div className="ots-rail-line">
          <div className={`ots-rail-fill tone-${model.tone}`} />
        </div>

        <div
          className="ots-rail-nodes"
          style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
        >
          {model.steps.map((step, idx) => {
            const actionTitle = getStepActionTitle ? getStepActionTitle(step) : '';
            const isInteractive = Boolean(onStepClick && actionTitle);
            const nodeBody = (
              <>
                <div className="ots-node-marker">
                  {step.state === 'active' && (
                    <svg className="ots-orbital-svg" viewBox="0 0 36 36" aria-hidden="true">
                      <circle cx="18" cy="18" r="16" />
                    </svg>
                  )}
                  {numbered ? (
                    <span className="ots-node-num">{String(idx + 1).padStart(2, '0')}</span>
                  ) : (
                    renderStepIcon(step, 12)
                  )}
                </div>
                <div className="ots-node-text">
                  <span className="ots-node-label">{step.label}</span>
                  <span className="ots-node-time">{step.timestamp}</span>
                </div>
              </>
            );

            if (onStepClick) {
              return (
                <button
                  key={step.key}
                  type="button"
                  disabled={!isInteractive || disabled}
                  onClick={() => isInteractive && onStepClick(step)}
                  title={actionTitle || step.label}
                  className={`ots-node state-${step.state} admin-timeline-node-btn ${
                    isInteractive ? 'is-clickable' : ''
                  }`}
                >
                  {nodeBody}
                </button>
              );
            }

            return (
              <div key={step.key} className={`ots-node state-${step.state}`}>
                {nodeBody}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ChronometerGauge({ pct, tone, label }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className={`ots-gauge tone-${tone}`}>
      <svg viewBox="0 0 60 60" className="ots-gauge-svg" aria-hidden="true">
        <circle className="ots-gauge-track" cx="30" cy="30" r={r} />
        <circle
          className="ots-gauge-arc"
          cx="30"
          cy="30"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="ots-gauge-val">{label}</div>
    </div>
  );
}

function VerticalMonolithList({ model }) {
  return (
    <div className="ots-vlist">
      {model.steps.map((step, index) => {
        const isLast = index === model.steps.length - 1;
        return (
          <div
            key={step.key}
            className={`ots-vitem state-${step.state} ${isLast ? 'is-last' : ''}`}
          >
            <div className="ots-vrail-col">
              <div className="ots-vdot">{renderStepIcon(step, 12)}</div>
              {!isLast && (
                <div className="ots-vline">
                  <span className="ots-vline-pulse" />
                </div>
              )}
            </div>
            <div className="ots-vcontent">
              <div className="ots-vhead">
                <strong>{step.label}</strong>
                <span>{step.fullTimestamp}</span>
              </div>
              <p>{step.detail}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function OrderTimelineSpotlight({
  variant = 'kinetic-laser-rail',
  order,
  item,
  actionSlot = null,
}) {
  const config = getTimelineVariantConfig(variant);
  const model = buildOrderTimelineModel(order, item);

  return (
    <div
      className={`ots-card ots-v--${config.id} ots-layout--${config.layout} tone-${model.tone}`}
      data-variant={config.id}
    >
      {/* 1. Kinetic Rail family (#1, #3, #6, #9, #11, #17, #19) */}
      {config.layout === 'rail' && (
        <>
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            {actionSlot && <div className="ots-action-slot">{actionSlot}</div>}
          </div>
          <KineticRailTrack
            model={model}
            numbered={config.id === 'bauhaus-geometric'}
            showHeader
          />
        </>
      )}

      {/* 2. Swiss Chronometer Dial (#2) */}
      {config.layout === 'gauge-split' && (
        <div className="ots-gauge-layout">
          <div className="ots-gauge-left">
            <ProductIdentity item={item} model={model} />
            <div className="ots-gauge-status-bar">
              <ChronometerGauge
                pct={model.progressPct}
                tone={model.tone}
                label={`${model.progressPct}%`}
              />
              <div>
                <span className={`ots-status-badge tone-${model.tone}`}>{model.badgeLabel}</span>
                <strong className="ots-gauge-head">{model.headline}</strong>
                <p className="ots-gauge-sub">{model.subline}</p>
              </div>
            </div>
          </div>
          <div className="ots-gauge-steps">
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-tick-row state-${step.state}`}>
                <span className="ots-tick-code">{step.code}</span>
                <span className="ots-tick-bar" />
                <div className="ots-tick-info">
                  <strong>{step.label}</strong>
                  <span>{step.timestamp}</span>
                </div>
              </div>
            ))}
            {actionSlot}
          </div>
        </div>
      )}

      {/* 4. Dot-Matrix Optical Track (#4) */}
      {config.layout === 'dot-matrix' && (
        <>
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            <div className="ots-head-right">
              <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
              {actionSlot}
            </div>
          </div>
          <div className="ots-matrix-deck">
            <div className="ots-matrix-leds" aria-hidden="true">
              {Array.from({ length: 24 }).map((_, idx) => {
                const threshold = ((idx + 1) / 24) * 100;
                const lit = threshold <= model.progressPct;
                const hot = lit && threshold > model.progressPct - 12;
                return (
                  <span
                    key={idx}
                    style={{ '--led-idx': idx }}
                    className={`ots-led ${lit ? 'is-lit' : ''} ${hot ? 'is-hot' : ''}`}
                  />
                );
              })}
            </div>
            <div
              className="ots-matrix-labels"
              style={{ gridTemplateColumns: `repeat(${model.steps.length}, minmax(0, 1fr))` }}
            >
              {model.steps.map((s) => (
                <div key={s.key} className={`ots-matrix-stage state-${s.state}`}>
                  <span>{s.code}</span>
                  <strong>{s.shortLabel}</strong>
                  <small>{s.timestamp}</small>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* 5. Floating Sliding Capsule (#5) */}
      {config.layout === 'capsule-track' && (
        <>
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            {actionSlot}
          </div>
          <div className="ots-capsule-bar">
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-capsule-slot state-${step.state}`}>
                <span className="ots-cap-dot">{renderStepIcon(step, 11)}</span>
                <div>
                  <strong>{step.shortLabel}</strong>
                  <span>{step.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 7. Architectural Vertical Monolith (#7) */}
      {config.layout === 'vertical-split' && (
        <div className="ots-split-grid">
          <div className="ots-split-left">
            <ProductIdentity item={item} model={model} />
            <div className={`ots-callout-box tone-${model.tone}`}>
              <div className="ots-callout-top">
                <span className={`ots-status-badge tone-${model.tone}`}>{model.badgeLabel}</span>
                <span className="ots-callout-order">{order?.orderNumber || 'MOB-2027'}</span>
              </div>
              <strong>{model.headline}</strong>
              <p>{model.subline}</p>
            </div>
            {actionSlot}
          </div>
          <VerticalMonolithList model={model} />
        </div>
      )}

      {/* 8. Signal Pulse Wave Rail (#8) */}
      {config.layout === 'wave-rail' && (
        <>
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
          </div>
          <div
            className="ots-wave-grid"
            style={{ gridTemplateColumns: `repeat(${model.steps.length}, minmax(0, 1fr))` }}
          >
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-wave-cell state-${step.state}`}>
                <div className="ots-wave-bars" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((b) => (
                    <span key={b} style={{ '--bar-i': b }} />
                  ))}
                </div>
                <strong>{step.label}</strong>
                <span>{step.timestamp}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 10. Frosted Prism Deck (#10) */}
      {config.layout === 'prism-cards' && (
        <>
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
          </div>
          <div
            className="ots-prism-grid"
            style={{ gridTemplateColumns: `repeat(${model.steps.length}, minmax(0, 1fr))` }}
          >
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-prism-tile state-${step.state}`}>
                <div className="ots-prism-sheen" aria-hidden="true" />
                <div className="ots-prism-top">
                  <span className="ots-prism-ico">{renderStepIcon(step, 13)}</span>
                  <span>{step.timestamp}</span>
                </div>
                <strong>{step.label}</strong>
                <p>{step.detail}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 12. Timeless Editorial Folio (#12) */}
      {config.layout === 'ledger' && (
        <div className="ots-ledger-grid">
          <div className="ots-ledger-summary">
            <ProductIdentity item={item} model={model} />
            <div className="ots-folio-status">
              <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
              <p>{model.subline}</p>
            </div>
            {actionSlot}
          </div>
          <div className="ots-ledger-table">
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-ledger-row state-${step.state}`}>
                <div className="ots-ledger-step">
                  <span className="ots-ledger-icon">{renderStepIcon(step, 12)}</span>
                  <div>
                    <strong>{step.label}</strong>
                    <span>{step.detail}</span>
                  </div>
                </div>
                <div className="ots-ledger-date">{step.fullTimestamp}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 13. Magnetic Anodized Dock (#13) */}
      {config.layout === 'dock' && (
        <div className="ots-dock-shell">
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
          </div>
          <div
            className="ots-dock-wells"
            style={{ gridTemplateColumns: `repeat(${model.steps.length}, minmax(0, 1fr))` }}
          >
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-dock-well state-${step.state}`}>
                <span className="ots-dock-glow" aria-hidden="true" />
                <div className="ots-dock-meta">
                  <span className="ots-dock-ico">{renderStepIcon(step, 12)}</span>
                  <span className="ots-dock-time">{step.timestamp}</span>
                </div>
                <strong>{step.shortLabel}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 14. Interlocking Kinetic Ribbon (#14) */}
      {config.layout === 'chevron-bar' && (
        <>
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
          </div>
          <div className="ots-chevron-strip">
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-chev-seg state-${step.state}`}>
                <span className="ots-chev-ico">{renderStepIcon(step, 12)}</span>
                <div>
                  <strong>{step.shortLabel}</strong>
                  <span>{step.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 15. Compact Horizon Sonar (#15) */}
      {config.layout === 'compact-inline' && (
        <div className="ots-compact-row">
          <div className="ots-compact-product">
            <ProductIdentity item={item} model={model} compact />
          </div>
          <div className="ots-compact-tracker">
            <div className="ots-compact-head">
              <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
              <span className="ots-compact-sub">{model.subline}</span>
            </div>
            <div className="ots-compact-dots">
              {model.steps.map((step, i) => (
                <div key={step.key} className={`ots-cdot-wrap state-${step.state}`}>
                  <span className="ots-cdot">{renderStepIcon(step, 10)}</span>
                  <span className="ots-cdot-label">{step.shortLabel}</span>
                  {i < model.steps.length - 1 && <span className="ots-cdot-bar" />}
                </div>
              ))}
            </div>
          </div>
          {actionSlot}
        </div>
      )}

      {/* 16. Liquid Sheen Conduit (#16) */}
      {config.layout === 'tube-bar' && (
        <>
          <div className="ots-card-head">
            <ProductIdentity item={item} model={model} />
            <span className={`ots-status-badge tone-${model.tone}`}>{model.headline}</span>
          </div>
          <div className="ots-tube-wrap">
            <div className="ots-tube-track">
              <div className="ots-tube-fluid" style={{ width: `${model.progressPct}%` }} />
            </div>
            <div
              className="ots-tube-labels"
              style={{ gridTemplateColumns: `repeat(${model.steps.length}, minmax(0, 1fr))` }}
            >
              {model.steps.map((s) => (
                <div key={s.key} className={`ots-tube-step state-${s.state}`}>
                  <strong>{s.shortLabel}</strong>
                  <span>{s.timestamp}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* 18. Bento Gauge Telemetry (#18) */}
      {config.layout === 'bento' && (
        <div className="ots-bento-grid">
          <div className="ots-bento-cell">
            <ProductIdentity item={item} model={model} />
          </div>
          <div className={`ots-bento-cell ots-bento-hero tone-${model.tone}`}>
            <ChronometerGauge
              pct={model.progressPct}
              tone={model.tone}
              label={`${model.progressPct}%`}
            />
            <div>
              <span className="ots-bento-kicker">TELEMETRY</span>
              <strong>{model.headline}</strong>
              <p>{model.subline}</p>
            </div>
          </div>
          <div className="ots-bento-cell ots-bento-steps">
            {model.steps.map((step) => (
              <div key={step.key} className={`ots-bento-step state-${step.state}`}>
                <span className="ots-bento-icon">{renderStepIcon(step, 12)}</span>
                <div className="ots-bento-copy">
                  <strong>{step.shortLabel}</strong>
                  <span>{step.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 20. Zen Minimalist Aura (#20) */}
      {config.layout === 'zen-horizon' && (
        <div className="ots-zen-wrap">
          <div className="ots-zen-top">
            <ProductIdentity item={item} model={model} compact />
            <div className="ots-zen-pill">
              <span className={`ots-zen-aura tone-${model.tone}`} />
              <strong>{model.headline}</strong>
            </div>
          </div>
          <KineticRailTrack model={model} showHeader={false} />
        </div>
      )}
    </div>
  );
}
