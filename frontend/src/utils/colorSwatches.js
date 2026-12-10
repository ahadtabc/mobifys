// Utility — Product Color Swatch Mapper

// --- Exact & Keyword Color Maps ---
const EXACT_COLOR_HEX = {
  'ceramic white': '#f3f4f6',
  'obsidian black': '#18181b',
  'python green': '#15803d',
  'industrial yellow': '#eab308',
  'martian red': '#dc2626',
  'pixie blue': '#2563eb',
  'titanium silver': '#94a3b8',
  'matte slate': '#475569',
  'arctic blue': '#38bdf8',
  'champagne gold': '#d4af37',
};

const STOREFRONT_SWATCH_RULES = [
  { keywords: ['obsidian', 'black', 'matte black', 'carbon', 'onyx'], hex: '#111827' },
  { keywords: ['white', 'pearl', 'ivory', 'frost', 'arctic'], hex: '#f3f4f6' },
  { keywords: ['silver', 'steel', 'titanium', 'chrome', 'alu'], hex: '#9ca3af' },
  { keywords: ['grey', 'gray', 'slate', 'graphite', 'space'], hex: '#4b5563' },
  { keywords: ['orange', 'copper', 'amber', 'coral', 'sunset'], hex: '#ff5722' },
  { keywords: ['blue', 'cobalt', 'navy', 'cyan', 'azure'], hex: '#2563eb' },
  { keywords: ['red', 'crimson', 'ruby'], hex: '#dc2626' },
  { keywords: ['green', 'emerald', 'olive', 'mint'], hex: '#059669' },
  { keywords: ['gold', 'champagne', 'brass'], hex: '#d97706' },
];

const ADMIN_SWATCH_RULES = [
  { keywords: ['black', 'obsidian'], hex: '#18181b' },
  { keywords: ['white', 'ceramic'], hex: '#f3f4f6' },
  { keywords: ['yellow', 'gold'], hex: '#eab308' },
  { keywords: ['green'], hex: '#16a34a' },
  { keywords: ['red', 'crimson'], hex: '#dc2626' },
  { keywords: ['blue', 'cyan'], hex: '#2563eb' },
  { keywords: ['purple', 'violet'], hex: '#7c3aed' },
  { keywords: ['orange'], hex: '#ff5722' },
  { keywords: ['silver', 'grey', 'gray'], hex: '#94a3b8' },
];

// --- Internal Matching Helper ---
const matchSwatchRule = (rules, lowerName) => {
  const match = rules.find((entry) =>
    entry.keywords.some((kw) => lowerName.includes(kw))
  );
  return match?.hex || '#ff5722';
};

// --- Exported Swatch Resolvers ---
export const getSwatchColor = (colorName = '') => {
  const key = String(colorName).trim().toLowerCase();
  if (EXACT_COLOR_HEX[key]) return EXACT_COLOR_HEX[key];
  return matchSwatchRule(ADMIN_SWATCH_RULES, key);
};

export const resolveColorHex = (colorName = '') =>
  matchSwatchRule(STOREFRONT_SWATCH_RULES, String(colorName).toLowerCase());
