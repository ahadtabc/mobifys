// ProductSpecsSpotlight: 20 modern & timeless System Specs & Highlights layout variants

import {
  CheckCircle2,
  Cpu,
  Layers,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { getSpecsVariantConfig } from './specsVariants';
import '@/styles/pages/user/catalog/components/ProductSpecsSpotlight.css';

const TOP_RIBBON_VARIANTS = new Set(['duotone-ribbon', 'compact-matrix', 'magazine-spread']);
const BOTTOM_DOCK_VARIANTS = new Set(['pill-dock']);
const LEFT_SPEC_VARIANTS = new Set(['editorial-monograph', 'symmetric-showcase']);

const formatIndex = (idx) => String(idx + 1).padStart(2, '0');

export default function ProductSpecsSpotlight({
  variant = 'swiss-grid',
  categoryName = 'AUTONOMOUS HARDWARE',
  headline = 'Engineered for Precision & Real-World Autonomy.',
  description = '',
  highlights = [],
  brand = 'Mobifys OEM',
  sku = 'N/A',
  selectedColor = '',
  selectedTier = '',
  surface = '',
  className = '',
}) {
  const config = getSpecsVariantConfig(variant);
  const configurationText =
    [selectedColor, selectedTier].filter(Boolean).join(' â€¢ ') || 'Standard';

  const specs = [
    { label: 'Brand', value: brand || 'Mobifys OEM', Icon: ShieldCheck, mono: false },
    { label: 'Selected SKU', value: sku || 'N/A', Icon: QrCode, mono: false },
    { label: 'Category', value: categoryName || 'Autonomous Robotics', Icon: Layers, mono: false },
    { label: 'Selected Configuration', value: configurationText, Icon: SlidersHorizontal, mono: false },
  ];

  const renderHeader = () => (
    <div className="psv-header">
      <span className="psv-eyebrow">
        <Cpu size={13} aria-hidden="true" />
        <span>{categoryName || 'AUTONOMOUS HARDWARE'}</span>
      </span>
      <h2 className="psv-headline">{headline}</h2>
      {description && <p className="psv-desc">{description}</p>}
    </div>
  );

  const renderHighlights = (showNumbers = false) => {
    if (!highlights?.length) return null;
    return (
      <ul className="psv-highlights">
        {highlights.map((item, idx) => (
          <li key={idx} className="psv-highlight-item">
            {showNumbers ? (
              <span className="psv-hl-num">{formatIndex(idx)}</span>
            ) : (
              <CheckCircle2 size={15} className="psv-hl-icon" aria-hidden="true" />
            )}
            <span className="psv-hl-text">{item}</span>
          </li>
        ))}
      </ul>
    );
  };

  const renderSpecsPanel = () => (
    <div className="psv-specs-panel" aria-label="System Specs and Highlights">
      <div className="psv-specs-head">
        <span className="psv-specs-kicker">
          <span className="psv-status-dot" aria-hidden="true" />
          SYSTEM SPECS &amp; HIGHLIGHTS
        </span>
        <span className="psv-specs-tag">SPEC SHEET</span>
      </div>

      <div className="psv-specs-grid">
        {specs.map(({ label, value, Icon, mono }) => (
          <div key={label} className="psv-spec-cell">
            <div className="psv-spec-label-row">
              <Icon size={12} className="psv-spec-icon" aria-hidden="true" />
              <span className="psv-spec-label">{label}</span>
            </div>
            <strong className={`psv-spec-value ${mono ? 'is-mono' : ''}`}>
              {value}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );

  const useNumberedHighlights = [
    'swiss-grid',
    'editorial-monograph',
    'stepped-index',
    'architecture-stack',
    'symmetric-showcase',
    'monochrome-hairline',
  ].includes(config.id);

  const isTopRibbon = TOP_RIBBON_VARIANTS.has(config.id);
  const isBottomDock = BOTTOM_DOCK_VARIANTS.has(config.id);
  const isLeftSpecs = LEFT_SPEC_VARIANTS.has(config.id);

  return (
    <section
      className={`psv-root psv-${config.id} ${
        surface === 'blueprint' ? 'psv-bg-blueprint' : ''
      } ${className}`.trim()}
      data-spec-variant={config.id}
    >
      {isTopRibbon ? (
        <div className="psv-layout-stacked">
          <div className="psv-stacked-top">
            {renderHeader()}
            {renderSpecsPanel()}
          </div>
          <div className="psv-stacked-body">{renderHighlights(useNumberedHighlights)}</div>
        </div>
      ) : isBottomDock ? (
        <div className="psv-layout-dock">
          {renderHeader()}
          {renderHighlights(false)}
          {renderSpecsPanel()}
        </div>
      ) : isLeftSpecs ? (
        <div className="psv-layout-split is-reversed">
          <div className="psv-split-specs-col">
            {config.id === 'symmetric-showcase' && renderHeader()}
            {renderSpecsPanel()}
          </div>
          <div className="psv-split-copy-col">
            {config.id !== 'symmetric-showcase' && renderHeader()}
            {config.id === 'symmetric-showcase' && (
              <div className="psv-sub-label">CORE CAPABILITIES</div>
            )}
            {renderHighlights(useNumberedHighlights)}
          </div>
        </div>
      ) : (
        <div className="psv-layout-split">
          <div className="psv-split-copy-col">
            {renderHeader()}
            {renderHighlights(useNumberedHighlights)}
          </div>
          <div className="psv-split-specs-col">{renderSpecsPanel()}</div>
        </div>
      )}
    </section>
  );
}
