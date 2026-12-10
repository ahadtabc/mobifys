// ProductVariantsModal: manage tiered product variants and finish pricing

import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Layers,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import './ProductVariantsModal.css';

// --- Constants & Helpers ---
const TIER_PRESETS = ['Standard', 'Pro', 'Developer', 'Enterprise'];

const COLOR_HEX_MAP = {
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

const getCategoryColorPresets = (categoryName = '') => {
  const lower = String(categoryName).toLowerCase();
  if (lower.includes('quad')) {
    return ['Industrial Yellow', 'Obsidian Black', 'Titanium Silver', 'Matte Slate'];
  }
  if (lower.includes('vac') || lower.includes('clean')) {
    return ['Ceramic White', 'Obsidian Black', 'Titanium Silver', 'Champagne Gold'];
  }
  if (lower.includes('toy')) {
    return ['Martian Red', 'Pixie Blue', 'Ceramic White', 'Arctic Blue'];
  }
  return ['Ceramic White', 'Obsidian Black', 'Python Green', 'Titanium Silver'];
};

const getSwatchColor = (colorName = '') => {
  const key = String(colorName).trim().toLowerCase();
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  if (key.includes('black') || key.includes('obsidian')) return '#18181b';
  if (key.includes('white') || key.includes('ceramic')) return '#f3f4f6';
  if (key.includes('yellow') || key.includes('gold')) return '#eab308';
  if (key.includes('green')) return '#16a34a';
  if (key.includes('red') || key.includes('crimson')) return '#dc2626';
  if (key.includes('blue')) return '#2563eb';
  if (key.includes('silver') || key.includes('grey') || key.includes('gray')) return '#94a3b8';
  return '#ff5722';
};

function groupVariantsIntoTiers(variants = [], baseRegularPrice = 0, baseSalePrice = 0) {
  const tierMap = new Map();

  variants.forEach((v, idx) => {
    const tierName = String(v.tier || 'Standard').trim() || 'Standard';
    const key = tierName.toLowerCase();

    if (!tierMap.has(key)) {
      tierMap.set(key, {
        _groupId: `tier-init-${tierMap.size}-${idx}`,
        tierName,
        regularPrice: v.regularPrice ? String(v.regularPrice) : String(baseRegularPrice || ''),
        salePrice: v.salePrice ? String(v.salePrice) : String(baseSalePrice || ''),
        items: [],
      });
    }

    const group = tierMap.get(key);
    const itemMrp = v.regularPrice ? String(v.regularPrice) : group.regularPrice;
    const itemSale = v.salePrice ? String(v.salePrice) : group.salePrice;
    const hasCustomPrice =
      (itemMrp && itemMrp !== group.regularPrice) ||
      (itemSale && itemSale !== group.salePrice);

    group.items.push({
      _draftId: v._id || `var-init-${idx}`,
      color: v.color || '',
      sku: v.sku || '',
      stock: String(v.stock ?? 5),
      customPrice: Boolean(hasCustomPrice),
      regularPrice: itemMrp,
      salePrice: itemSale,
    });
  });

  return Array.from(tierMap.values());
}

// --- Modal ---
export default function ProductVariantsModal({
  isOpen,
  variants,
  baseRegularPrice = 0,
  baseSalePrice = 0,
  baseStock = 0,
  baseSku = '',
  categoryName = '',
  onClose,
  onSave,
}) {
  if (!isOpen) return null;

  return (
    <ProductVariantsDialog
      variants={variants}
      baseRegularPrice={baseRegularPrice}
      baseSalePrice={baseSalePrice}
      baseStock={baseStock}
      baseSku={baseSku}
      categoryName={categoryName}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function ProductVariantsDialog({
  variants,
  baseRegularPrice,
  baseSalePrice,
  baseStock,
  baseSku,
  categoryName,
  onClose,
  onSave,
}) {
  // --- State ---
  const seqRef = useRef(variants.length + 10);
  const backdropPointerDownRef = useRef(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeTierFilter, setActiveTierFilter] = useState('all');
  const [showAddTierBar, setShowAddTierBar] = useState(false);
  const [newTierInput, setNewTierInput] = useState('');

  const [tierGroups, setTierGroups] = useState(() =>
    groupVariantsIntoTiers(variants, baseRegularPrice, baseSalePrice)
  );

  const colorSuggestions = useMemo(
    () => getCategoryColorPresets(categoryName),
    [categoryName]
  );

  const nextSeq = () => {
    seqRef.current += 1;
    return seqRef.current;
  };

  // --- Handlers ---
  const handleQuickDualSetup = () => {
    setHasUnsavedChanges(true);
    const defaultColors = colorSuggestions.slice(0, 2);
    const stdMrp = baseRegularPrice > 0 ? String(baseRegularPrice) : '';
    const stdSale = baseSalePrice > 0 ? String(baseSalePrice) : '';
    const proMrp = baseRegularPrice > 0 ? String(Math.round(baseRegularPrice * 1.15)) : '';
    const proSale = baseSalePrice > 0 ? String(Math.round(baseSalePrice * 1.15)) : '';

    setTierGroups([
      {
        _groupId: `tier-${nextSeq()}`,
        tierName: 'Standard',
        regularPrice: stdMrp,
        salePrice: stdSale,
        items: defaultColors.map((col) => ({
          _draftId: `var-${nextSeq()}`,
          color: col,
          sku: '',
          stock: '5',
          customPrice: false,
          regularPrice: stdMrp,
          salePrice: stdSale,
        })),
      },
      {
        _groupId: `tier-${nextSeq()}`,
        tierName: 'Pro',
        regularPrice: proMrp,
        salePrice: proSale,
        items: defaultColors.map((col) => ({
          _draftId: `var-${nextSeq()}`,
          color: col,
          sku: '',
          stock: '5',
          customPrice: false,
          regularPrice: proMrp,
          salePrice: proSale,
        })),
      },
    ]);
    setActiveTierFilter('all');
  };

  const handleCreateTierGroup = (tierLabel, copyFromFirst = true) => {
    const cleanName = String(tierLabel || '').trim();
    if (!cleanName) {
      toast.error('Enter a tier name (e.g. Standard, Pro, Enterprise)');
      return;
    }

    const exists = tierGroups.some(
      (g) => g.tierName.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (exists) {
      toast.error(`${cleanName} tier already exists`);
      setActiveTierFilter(cleanName);
      return;
    }

    setHasUnsavedChanges(true);
    const groupId = `tier-${nextSeq()}`;
    const baseMrpStr = baseRegularPrice > 0 ? String(baseRegularPrice) : '';
    const baseSaleStr = baseSalePrice > 0 ? String(baseSalePrice) : '';

    setTierGroups((prev) => {
      const templateGroup = copyFromFirst ? prev[0] : null;
      const seedColors =
        templateGroup && templateGroup.items.length > 0
          ? templateGroup.items.map((item) => item.color || colorSuggestions[0])
          : [colorSuggestions[0] || 'Ceramic White'];

      const nextGroup = {
        _groupId: groupId,
        tierName: cleanName,
        regularPrice: baseMrpStr,
        salePrice: baseSaleStr,
        items: seedColors.map((color) => ({
          _draftId: `var-${nextSeq()}`,
          color,
          sku: '',
          stock: '5',
          customPrice: false,
          regularPrice: baseMrpStr,
          salePrice: baseSaleStr,
        })),
      };

      return [...prev, nextGroup];
    });

    setNewTierInput('');
    setShowAddTierBar(false);
    setActiveTierFilter('all');
  };

  const handleUpdateTierField = (groupId, key, value) => {
    setHasUnsavedChanges(true);
    setTierGroups((prev) =>
      prev.map((group) => {
        if (group._groupId !== groupId) return group;
        const updated = { ...group, [key]: value };
        if (key === 'regularPrice' || key === 'salePrice') {
          updated.items = group.items.map((item) =>
            item.customPrice ? item : { ...item, [key]: value }
          );
        }
        return updated;
      })
    );
  };

  const handleRemoveTierGroup = (groupId) => {
    setHasUnsavedChanges(true);
    setTierGroups((prev) => prev.filter((g) => g._groupId !== groupId));
    setActiveTierFilter('all');
  };

  const handleAddFinish = (groupId, presetColor = '') => {
    setHasUnsavedChanges(true);
    const draftId = `var-${nextSeq()}`;
    setTierGroups((prev) =>
      prev.map((group) => {
        if (group._groupId !== groupId) return group;
        const usedColors = new Set(group.items.map((i) => i.color.trim().toLowerCase()));
        const nextSuggested =
          presetColor ||
          colorSuggestions.find((c) => !usedColors.has(c.toLowerCase())) ||
          '';

        return {
          ...group,
          items: [
            ...group.items,
            {
              _draftId: draftId,
              color: nextSuggested,
              sku: '',
              stock: '5',
              customPrice: false,
              regularPrice: group.regularPrice,
              salePrice: group.salePrice,
            },
          ],
        };
      })
    );
  };

  const handleDuplicateFinish = (groupId, itemIndex) => {
    setHasUnsavedChanges(true);
    const copyId = `var-copy-${nextSeq()}`;
    setTierGroups((prev) =>
      prev.map((group) => {
        if (group._groupId !== groupId) return group;
        const source = group.items[itemIndex];
        if (!source) return group;
        const nextItems = [...group.items];
        nextItems.splice(itemIndex + 1, 0, {
          ...source,
          _draftId: copyId,
          sku: '',
        });
        return { ...group, items: nextItems };
      })
    );
  };

  const handleUpdateFinish = (groupId, itemId, key, value) => {
    setHasUnsavedChanges(true);
    setTierGroups((prev) =>
      prev.map((group) => {
        if (group._groupId !== groupId) return group;
        return {
          ...group,
          items: group.items.map((item) => {
            if (item._draftId !== itemId) return item;
            if (key === 'customPrice') {
              return value
                ? { ...item, customPrice: true }
                : {
                    ...item,
                    customPrice: false,
                    regularPrice: group.regularPrice,
                    salePrice: group.salePrice,
                  };
            }
            return { ...item, [key]: value };
          }),
        };
      })
    );
  };

  const handleRemoveFinish = (groupId, itemId) => {
    setHasUnsavedChanges(true);
    setTierGroups((prev) =>
      prev
        .map((group) => {
          if (group._groupId !== groupId) return group;
          return {
            ...group,
            items: group.items.filter((item) => item._draftId !== itemId),
          };
        })
        .filter((group) => group.items.length > 0)
    );
  };

  const handleSave = () => {
    const flattened = [];
    const seenTiers = new Set();

    for (let gIdx = 0; gIdx < tierGroups.length; gIdx++) {
      const group = tierGroups[gIdx];
      const tierName = group.tierName.trim() || 'Standard';
      const tierKey = tierName.toLowerCase();

      if (seenTiers.has(tierKey)) {
        toast.error(`Duplicate tier name "${tierName}". Please use distinct tier names.`);
        return;
      }
      seenTiers.add(tierKey);

      const groupMrp = Number(group.regularPrice);
      const groupSale = Number(group.salePrice);

      for (let iIdx = 0; iIdx < group.items.length; iIdx++) {
        const item = group.items[iIdx];
        const color = item.color.trim();
        const regularPrice = item.customPrice ? Number(item.regularPrice) : groupMrp;
        const salePrice = item.customPrice ? Number(item.salePrice) : groupSale;
        const stock = Number(item.stock);

        if (!color) {
          toast.error(`${tierName} finish #${iIdx + 1}: please enter a Finish / Color name`);
          return;
        }
        if (!Number.isFinite(regularPrice) || regularPrice <= 0) {
          toast.error(`${tierName} (${color}): MRP must be greater than ₹0`);
          return;
        }
        if (!Number.isFinite(salePrice) || salePrice <= 0) {
          toast.error(`${tierName} (${color}): Sale price must be greater than ₹0`);
          return;
        }
        if (salePrice > regularPrice) {
          toast.error(`${tierName} (${color}): Sale price cannot exceed MRP`);
          return;
        }
        if (!Number.isInteger(stock) || stock < 0) {
          toast.error(`${tierName} (${color}): Stock must be 0 or a positive whole number`);
          return;
        }

        flattened.push({
          color,
          tier: tierName,
          sku: item.sku.trim().toUpperCase(),
          regularPrice,
          salePrice,
          stock,
        });
      }
    }

    onSave(flattened);
  };

  // --- Derived State ---
  const totalVariants = tierGroups.reduce((sum, g) => sum + g.items.length, 0);
  const totalUnits = tierGroups.reduce(
    (sum, g) =>
      sum + g.items.reduce((s, item) => s + Math.max(0, parseInt(item.stock, 10) || 0), 0),
    0
  );

  const visibleGroups =
    activeTierFilter === 'all'
      ? tierGroups
      : tierGroups.filter(
          (g) => g.tierName.trim().toLowerCase() === activeTierFilter.toLowerCase()
        );

  const missingPresetTiers = TIER_PRESETS.filter(
    (preset) =>
      !tierGroups.some((g) => g.tierName.trim().toLowerCase() === preset.toLowerCase())
  );

  // --- Render ---
  return (
    <div
      className="crop-modal-backdrop"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const startedOnBackdrop = backdropPointerDownRef.current;
        backdropPointerDownRef.current = false;
        if (startedOnBackdrop && e.target === e.currentTarget && !hasUnsavedChanges) {
          onClose();
        }
      }}
    >
      <div
        className="pvm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pvm-title"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="pvm-header">
          <div>
            <h3 id="pvm-title">Manage Product Variants</h3>
            <p>
              Organize finishes by Package Tier ({categoryName || 'Catalog Unit'}) with shared tier pricing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="crop-modal-close"
            aria-label="Close variants dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Base Defaults */}
        <div className="pvm-base-bar">
          <span className="pvm-base-label">Base Defaults</span>
          <div className="pvm-base-metrics">
            <span>
              MRP:{' '}
              <strong>
                {baseRegularPrice > 0 ? `₹${baseRegularPrice.toLocaleString('en-IN')}` : 'Not set'}
              </strong>
            </span>
            <span>
              Sale:{' '}
              <strong>
                {baseSalePrice > 0 ? `₹${baseSalePrice.toLocaleString('en-IN')}` : 'Not set'}
              </strong>
            </span>
            <span>
              Stock: <strong>{Number.isFinite(baseStock) ? baseStock : 0}</strong>
            </span>
            {baseSku && (
              <span>
                SKU: <strong>{baseSku.toUpperCase()}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Tier Tabs */}
        {tierGroups.length > 0 && (
          <div className="pvm-toolbar">
            <div className="pvm-tier-tabs" role="tablist" aria-label="Filter variants by tier">
              <button
                type="button"
                role="tab"
                aria-selected={activeTierFilter === 'all'}
                onClick={() => setActiveTierFilter('all')}
                className={`pvm-tier-tab ${activeTierFilter === 'all' ? 'active' : ''}`}
              >
                All Tiers <span>{totalVariants}</span>
              </button>
              {tierGroups.map((group) => {
                const label = group.tierName.trim() || 'Standard';
                const isSelected = activeTierFilter.toLowerCase() === label.toLowerCase();
                return (
                  <button
                    key={group._groupId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTierFilter(label)}
                    className={`pvm-tier-tab ${isSelected ? 'active' : ''}`}
                  >
                    {label} <span>{group.items.length}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAddTierBar((v) => !v)}
              className="pvm-add-tier-toggle"
            >
              <Plus size={13} /> Add Tier
            </button>
          </div>
        )}

        {/* Add Tier Drawer */}
        {showAddTierBar && (
          <div className="pvm-add-tier-drawer">
            <div className="pvm-preset-chips">
              {missingPresetTiers.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleCreateTierGroup(preset, true)}
                  className="pvm-preset-chip"
                >
                  <Plus size={12} /> {preset}
                  {tierGroups.length > 0 ? ' (copy finishes)' : ''}
                </button>
              ))}
            </div>
            <div className="pvm-custom-tier-row">
              <input
                type="text"
                value={newTierInput}
                onChange={(e) => setNewTierInput(e.target.value)}
                placeholder="Or type custom tier (e.g. Research, Studio)..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCreateTierGroup(newTierInput, true);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => handleCreateTierGroup(newTierInput, true)}
                className="pvm-custom-tier-btn"
              >
                Create Tier
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="pvm-body">
          <datalist id="pvm-color-presets">
            {[
              ...new Set([
                ...colorSuggestions,
                'Ceramic White',
                'Obsidian Black',
                'Python Green',
                'Industrial Yellow',
                'Martian Red',
                'Pixie Blue',
                'Titanium Silver',
                'Matte Slate',
                'Arctic Blue',
              ]),
            ].map((color) => (
              <option key={color} value={color} />
            ))}
          </datalist>

          {tierGroups.length === 0 ? (
            <div className="pvm-empty">
              <div className="pvm-empty-icon">
                <Layers size={22} />
              </div>
              <h4>No variants configured yet</h4>
              <p>
                Group finishes cleanly under <strong>Standard</strong> or <strong>Pro</strong>{' '}
                packages, with shared tier pricing and per-color stock.
              </p>
              <div className="pvm-empty-actions">
                <button
                  type="button"
                  onClick={handleQuickDualSetup}
                  className="btn-add-category"
                >
                  <Sparkles size={14} /> Quick Setup: Standard + Pro
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateTierGroup('Standard', false)}
                  className="btn-secondary-outline"
                >
                  <Plus size={14} /> Start with Standard Tier
                </button>
              </div>
            </div>
          ) : (
            <div className="pvm-tier-groups">
              {visibleGroups.map((group) => {
                const mrp = Number(group.regularPrice) || 0;
                const sale = Number(group.salePrice) || 0;
                const hasPriceError = sale > mrp && mrp > 0;
                const pctOff =
                  mrp > 0 && sale > 0 && sale <= mrp
                    ? Math.round(((mrp - sale) / mrp) * 100)
                    : 0;
                const groupStock = group.items.reduce(
                  (sum, item) => sum + Math.max(0, parseInt(item.stock, 10) || 0),
                  0
                );
                const unusedSuggestions = colorSuggestions.filter(
                  (c) =>
                    !group.items.some(
                      (item) => item.color.trim().toLowerCase() === c.toLowerCase()
                    )
                );

                return (
                  <section key={group._groupId} className="pvm-tier-card">
                    {/* Tier Header */}
                    <div className="pvm-tier-head">
                      <div className="pvm-tier-title-wrap">
                        <span className="pvm-tier-icon">
                          <Tag size={13} />
                        </span>
                        <input
                          type="text"
                          value={group.tierName}
                          aria-label="Tier name"
                          placeholder="Tier name"
                          className="pvm-tier-name-input"
                          onChange={(e) =>
                            handleUpdateTierField(group._groupId, 'tierName', e.target.value)
                          }
                        />
                        <span className="pvm-tier-meta">
                          {group.items.length} {group.items.length === 1 ? 'finish' : 'finishes'} ·{' '}
                          {groupStock} units
                        </span>
                        {pctOff > 0 && <span className="pvm-discount-tag">{pctOff}% OFF</span>}
                        {hasPriceError && (
                          <span className="pvm-error-tag">Sale exceeds MRP</span>
                        )}
                      </div>

                      <div className="pvm-tier-pricing">
                        <label className="pvm-inline-price">
                          <span>MRP (₹)</span>
                          <input
                            type="number"
                            min="1"
                            value={group.regularPrice}
                            placeholder="0"
                            onChange={(e) =>
                              handleUpdateTierField(group._groupId, 'regularPrice', e.target.value)
                            }
                          />
                        </label>

                        <label className="pvm-inline-price">
                          <span>Sale (₹)</span>
                          <input
                            type="number"
                            min="1"
                            value={group.salePrice}
                            placeholder="0"
                            className={hasPriceError ? 'has-error' : ''}
                            onChange={(e) =>
                              handleUpdateTierField(group._groupId, 'salePrice', e.target.value)
                            }
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => handleRemoveTierGroup(group._groupId)}
                          className="pvm-icon-btn danger"
                          title={`Remove ${group.tierName || 'tier'} group`}
                          aria-label={`Remove ${group.tierName || 'tier'} group`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Finish Rows */}
                    <div className="pvm-finish-list">
                      <div className="pvm-finish-cols-head" aria-hidden="true">
                        <span>Finish / Color</span>
                        <span>Stock</span>
                        <span>Variant SKU (Optional)</span>
                        <span style={{ textAlign: 'right' }}>Actions</span>
                      </div>

                      {group.items.map((item, itemIdx) => {
                        const itemMrp = Number(item.regularPrice) || 0;
                        const itemSale = Number(item.salePrice) || 0;
                        const itemPriceErr = item.customPrice && itemSale > itemMrp && itemMrp > 0;

                        return (
                          <div key={item._draftId} className="pvm-finish-row-wrap">
                            <div className="pvm-finish-row">
                              <div className="pvm-color-input-wrap">
                                <span
                                  className="pvm-color-dot"
                                  style={{ backgroundColor: getSwatchColor(item.color) }}
                                  aria-hidden="true"
                                />
                                <input
                                  type="text"
                                  list="pvm-color-presets"
                                  value={item.color}
                                  placeholder="e.g. Ceramic White"
                                  onChange={(e) =>
                                    handleUpdateFinish(
                                      group._groupId,
                                      item._draftId,
                                      'color',
                                      e.target.value
                                    )
                                  }
                                />
                              </div>

                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={item.stock}
                                aria-label="Finish stock"
                                className="pvm-compact-input"
                                onChange={(e) =>
                                  handleUpdateFinish(
                                    group._groupId,
                                    item._draftId,
                                    'stock',
                                    e.target.value
                                  )
                                }
                              />

                              <input
                                type="text"
                                value={item.sku}
                                placeholder="Auto or custom SKU"
                                aria-label="Variant SKU"
                                className="pvm-compact-input pvm-sku-input"
                                onChange={(e) =>
                                  handleUpdateFinish(
                                    group._groupId,
                                    item._draftId,
                                    'sku',
                                    e.target.value
                                  )
                                }
                              />

                              <div className="pvm-row-actions">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateFinish(
                                      group._groupId,
                                      item._draftId,
                                      'customPrice',
                                      !item.customPrice
                                    )
                                  }
                                  className={`pvm-mini-btn ${item.customPrice ? 'is-active' : ''}`}
                                  title={
                                    item.customPrice
                                      ? 'Use shared tier price'
                                      : 'Set custom price for this finish'
                                  }
                                >
                                  ₹
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateFinish(group._groupId, itemIdx)}
                                  className="pvm-mini-btn"
                                  title="Duplicate finish"
                                  aria-label="Duplicate finish"
                                >
                                  <Copy size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFinish(group._groupId, item._draftId)}
                                  className="pvm-mini-btn danger"
                                  title="Remove finish"
                                  aria-label="Remove finish"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>

                            {item.customPrice && (
                              <div className="pvm-custom-price-row">
                                <span>Custom finish override:</span>
                                <label>
                                  MRP ₹
                                  <input
                                    type="number"
                                    min="1"
                                    value={item.regularPrice}
                                    onChange={(e) =>
                                      handleUpdateFinish(
                                        group._groupId,
                                        item._draftId,
                                        'regularPrice',
                                        e.target.value
                                      )
                                    }
                                  />
                                </label>
                                <label>
                                  Sale ₹
                                  <input
                                    type="number"
                                    min="1"
                                    value={item.salePrice}
                                    className={itemPriceErr ? 'has-error' : ''}
                                    onChange={(e) =>
                                      handleUpdateFinish(
                                        group._groupId,
                                        item._draftId,
                                        'salePrice',
                                        e.target.value
                                      )
                                    }
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Tier Footer */}
                    <div className="pvm-tier-foot">
                      <button
                        type="button"
                        onClick={() => handleAddFinish(group._groupId)}
                        className="pvm-add-finish-btn"
                      >
                        <Plus size={13} /> Add Finish to {group.tierName || 'Tier'}
                      </button>

                      {unusedSuggestions.length > 0 && (
                        <div className="pvm-quick-color-chips">
                          {unusedSuggestions.slice(0, 3).map((color) => (
                            <button
                              key={color}
                              type="button"
                              onClick={() => handleAddFinish(group._groupId, color)}
                              className="pvm-color-chip"
                              title={`Quick add ${color}`}
                            >
                              <span
                                className="pvm-color-dot"
                                style={{ backgroundColor: getSwatchColor(color) }}
                              />
                              + {color}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pvm-footer">
          <div className="pvm-footer-left">
            <span className="pvm-footer-summary">
              {tierGroups.length} {tierGroups.length === 1 ? 'tier' : 'tiers'} · {totalVariants}{' '}
              {totalVariants === 1 ? 'variant' : 'variants'} · {totalUnits} total units
            </span>
          </div>

          <div className="pvm-footer-actions">
            <button type="button" onClick={onClose} className="btn-secondary-outline">
              Cancel
            </button>
            <button type="button" onClick={handleSave} className="btn-add-category">
              <Check size={14} /> Save Variants
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
