// Specification Detail Section Variants: 20 modern & timeless architectural presets

export const SPEC_SECTION_VARIANTS = [
  {
    number: 1,
    id: 'swiss-grid',
    name: 'Swiss Grid Ledger',
    category: 'Architectural',
    description: '1px structural hairlines, numbered highlight cells, and a crisp key-value ledger.',
  },
  {
    number: 2,
    id: 'obsidian-slate',
    name: 'Obsidian Hardware Slate',
    category: 'Dark Telemetry',
    description: 'Bright highlight narrative paired with a high-contrast dark slate spec telemetry card.',
  },
  {
    number: 3,
    id: 'bento-matrix',
    name: 'Bento Precision Matrix',
    category: 'Modular Grid',
    description: 'Asymmetric modular bento cards separating headline, hardware KPIs, and feature pills.',
  },
  {
    number: 4,
    id: 'editorial-monograph',
    name: 'Editorial Monograph',
    category: 'Editorial',
    description: 'Refined sidebar spec index paired with spacious two-column numbered highlights.',
  },
  {
    number: 5,
    id: 'braun-instrument',
    name: 'Braun Functional Instrument',
    category: 'Minimalist',
    description: 'Dieter Rams inspired warm surface, orange LED status dot, and structured hardware table.',
  },
  {
    number: 6,
    id: 'blueprint-cad',
    name: 'Blueprint CAD Frame',
    category: 'Architectural',
    description: 'Subtle engineering dot-grid canvas, crosshair corner ticks, and monospace SKU callouts.',
  },
  {
    number: 7,
    id: 'duotone-ribbon',
    name: 'Dual-Tone Top Ribbon',
    category: 'Dark Telemetry',
    description: 'Full-width obsidian spec bar above a spacious three-column highlight grid.',
  },
  {
    number: 8,
    id: 'stepped-index',
    name: 'Stepped Index Dossier',
    category: 'Editorial',
    description: 'Oversized numeral markers and clean horizontal dividers anchored by a vertical spec rail.',
  },
  {
    number: 9,
    id: 'studio-glass',
    name: 'Studio Glassmorphic Plate',
    category: 'Modular Grid',
    description: 'Layered translucent spec surfaces over a subtle studio radial highlight.',
  },
  {
    number: 10,
    id: 'nordic-table',
    name: 'Nordic Minimalist Table',
    category: 'Minimalist',
    description: 'Generous whitespace, flat hairline key-value spec table, and quiet checkmarks.',
  },
  {
    number: 11,
    id: 'pill-dock',
    name: 'Floating Spec Dock',
    category: 'Modular Grid',
    description: 'Centered overview header anchored by a sleek rounded dark hardware spec dock below.',
  },
  {
    number: 12,
    id: 'carbon-telemetry',
    name: 'Carbon Full-Dark Telemetry',
    category: 'Dark Telemetry',
    description: 'Full obsidian carbon chassis with orange accent bar and luminous glass spec cards.',
  },
  {
    number: 13,
    id: 'architecture-stack',
    name: 'Vertical Stack Rail',
    category: 'Architectural',
    description: 'Connected left timeline rail mapping architecture capabilities to right spec blocks.',
  },
  {
    number: 14,
    id: 'magazine-spread',
    name: 'Minimal Magazine Spread',
    category: 'Editorial',
    description: 'Balanced display header above a symmetrical two-panel capability and specification spread.',
  },
  {
    number: 15,
    id: 'compact-matrix',
    name: 'Compact Spec Sheet',
    category: 'Architectural',
    description: 'High-density engineering sheet with top micro-spec strip and 2-column ruled rows.',
  },
  {
    number: 16,
    id: 'warm-titanium',
    name: 'Warm Titanium Well',
    category: 'Modular Grid',
    description: 'Brushed neutral titanium gradient frame with inset spec wells and tactile badges.',
  },
  {
    number: 17,
    id: 'edge-accent',
    name: 'Orange Spine Accent',
    category: 'Minimalist',
    description: 'Signature 4px vertical #FF5722 left accent spine paired with crisp spec ledger lines.',
  },
  {
    number: 18,
    id: 'modular-notch',
    name: 'Precision Chamfer Panel',
    category: 'Dark Telemetry',
    description: 'Technical beveled aesthetic, monospaced telemetry headers, and structured spec badges.',
  },
  {
    number: 19,
    id: 'symmetric-showcase',
    name: 'Symmetric 50/50 Split',
    category: 'Editorial',
    description: 'Even two-column showcase: left narrative + icon spec cards, right numbered capability feed.',
  },
  {
    number: 20,
    id: 'monochrome-hairline',
    name: 'Pure Monochrome Hairline',
    category: 'Minimalist',
    description: 'Timeless borderless top-and-bottom rule layout stripped of box clutter.',
  },
];

export const SPEC_VARIANT_CATEGORIES = [
  'All',
  'Architectural',
  'Dark Telemetry',
  'Editorial',
  'Modular Grid',
  'Minimalist',
];

export const getSpecsVariantConfig = (variant = 'swiss-grid') => {
  if (typeof variant === 'number') {
    return (
      SPEC_SECTION_VARIANTS.find((v) => v.number === variant) ||
      SPEC_SECTION_VARIANTS[0]
    );
  }
  const clean = String(variant).trim().toLowerCase();
  const byNumber = Number(clean);
  if (Number.isInteger(byNumber) && byNumber >= 1 && byNumber <= 20) {
    return SPEC_SECTION_VARIANTS[byNumber - 1];
  }
  return (
    SPEC_SECTION_VARIANTS.find((v) => v.id === clean) ||
    SPEC_SECTION_VARIANTS[0]
  );
};
