// ProductForm Helpers: validation constants, hydration, variant matrix, and FormData builders

import { getSwatchColor } from '@/utils/colorSwatches';

export const NO_SPECIAL_CHARS_REGEX = /^[A-Za-z0-9\s]+$/;
export const SKU_REGEX = /^[A-Za-z0-9-]+$/;
export const WHOLE_NUMBER_REGEX = /^\d+$/;
export const POSITIVE_PRICE_REGEX = /^\d+(?:\.\d{1,2})?$/;

export const hasNoSpecialChars = (value = '') => {
  const trimmed = String(value).trim();
  return /[A-Za-z0-9]/.test(trimmed) && NO_SPECIAL_CHARS_REGEX.test(trimmed);
};

export const makeComboKey = (color = '', tier = '') =>
  `${String(color).trim().toLowerCase()}::${String(tier).trim().toLowerCase()}`;

export const getTierSortWeight = (tierName = '', defaultTier = '') => {
  const lower = String(tierName).trim().toLowerCase();
  if (defaultTier && lower === defaultTier.toLowerCase()) return -1;
  if (lower === 'standard') return 0;
  if (lower === 'pro') return 1;
  return 2;
};

export const toSkuToken = (value = '') => {
  const words = String(value)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 3);
  return words
    .slice(0, 2)
    .map((word) => word.slice(0, 2))
    .join('');
};

export const buildAutoVariantSku = (baseSku = '', color = '', tier = '', usedSet = new Set()) => {
  const cleanBase = String(baseSku || '').trim().toUpperCase();
  if (!cleanBase) return '';
  const parts = [cleanBase, toSkuToken(color), toSkuToken(tier)].filter(Boolean);
  const root = parts.join('-') || cleanBase;
  let candidate = root;
  let suffix = 2;
  while (usedSet.has(candidate)) {
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
  usedSet.add(candidate);
  return candidate;
};

export const hydrateProductFormData = (p) => {
  const formDefaults = {
    name: p.name || '',
    sku: p.sku || '',
    brand: p.brand || '',
    category: p.category?._id || p.category || '',
    regularPrice: String(p.regularPrice || ''),
    salePrice: String(p.salePrice || ''),
    stock: String(p.stock ?? 0),
    maxOrderQuantity: String(p.maxOrderQuantity ?? 5),
    description: p.description || '',
    isListed: Boolean(p.isListed),
    isFeatured: Boolean(p.isFeatured),
  };

  const nextColors = [];
  const seenColorKeys = new Set();
  const urlColorMap = new Map();

  (p.colorImages || []).forEach((group) => {
    const cleanName = String(group?.color || '').trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    if (!seenColorKeys.has(key)) {
      seenColorKeys.add(key);
      nextColors.push({
        id: `col-init-${nextColors.length}`,
        name: cleanName,
        hex: group.hex || getSwatchColor(cleanName),
      });
    }
    (group.images || []).forEach((url) => {
      if (url && !urlColorMap.has(url)) {
        urlColorMap.set(url, cleanName);
      }
    });
  });

  const nextTiers = [];
  const seenTierKeys = new Set();
  const nextMatrix = {};
  const variantList = Array.isArray(p.variants) ? p.variants : [];
  let hydratedDefaultTier = '';

  variantList.forEach((v) => {
    const cName = String(v.color || '').trim();
    const tName = String(v.tier || '').trim();

    if (cName && !seenColorKeys.has(cName.toLowerCase())) {
      seenColorKeys.add(cName.toLowerCase());
      nextColors.push({
        id: `col-var-${nextColors.length}`,
        name: cName,
        hex: getSwatchColor(cName),
      });
    }

    if (tName && !seenTierKeys.has(tName.toLowerCase())) {
      seenTierKeys.add(tName.toLowerCase());
      nextTiers.push({
        id: `tier-var-${nextTiers.length}`,
        name: tName,
      });
    }
  });

  if (variantList.length > 0) {
    variantList.forEach((v) => {
      const cName = nextColors.length > 0 ? String(v.color || '').trim() : '';
      const tName = nextTiers.length > 0 ? String(v.tier || '').trim() : '';
      const key = makeComboKey(cName, tName);
      const savedSku = String(v.sku || '').trim().toUpperCase();
      nextMatrix[key] = {
        regularPrice: v.regularPrice ? String(v.regularPrice) : '',
        salePrice: v.salePrice ? String(v.salePrice) : '',
        stock:
          v.stock !== undefined && v.stock !== null
            ? String(v.stock)
            : String(p.stock ?? 0),
        maxOrderQuantity:
          v.maxOrderQuantity !== undefined && v.maxOrderQuantity !== null
            ? String(v.maxOrderQuantity)
            : String(p.maxOrderQuantity ?? 5),
        sku: savedSku,
        skuManual: Boolean(savedSku),
      };
      if (v.isFeatured && !hydratedDefaultTier && tName) {
        hydratedDefaultTier = tName;
      }
    });

    if (!hydratedDefaultTier && nextTiers.length > 0) {
      hydratedDefaultTier =
        nextTiers.find((t) => t.name.toLowerCase() === 'standard')?.name ||
        nextTiers[0].name;
    }
  }

  const hydratedGallery = (p.images || []).map((url, idx) => ({
    id: `existing-${idx}-${url}`,
    url,
    file: null,
    sourceFile: null,
    color: urlColorMap.get(url) || '',
  }));

  const nextTierDescriptions = {};
  (p.tierDescriptions || []).forEach((td) => {
    const cleanTier = String(td?.tier || '').trim().toLowerCase();
    if (cleanTier) {
      nextTierDescriptions[cleanTier] = String(td?.description || '');
    }
  });
  nextTiers.forEach((t) => {
    const key = t.name.toLowerCase();
    if (nextTierDescriptions[key] === undefined) {
      nextTierDescriptions[key] = p.description || '';
    }
  });

  let initialImageColor = '';
  if (nextColors.length > 0) {
    const hasMatchingPhotos = hydratedGallery.some(
      (g) => g.color.toLowerCase() === nextColors[0].name.toLowerCase()
    );
    const hasShared = hydratedGallery.some((g) => !g.color);
    initialImageColor =
      hasMatchingPhotos || !hasShared ? nextColors[0].name : '__general__';
  }

  return {
    formDefaults,
    colors: nextColors,
    tiers: nextTiers,
    defaultTier: hydratedDefaultTier,
    variantMatrix: nextMatrix,
    tierDescriptions: nextTierDescriptions,
    gallery: hydratedGallery,
    initialImageColor,
  };
};

export const buildVariantCombinations = ({
  colorOptions,
  sortedTierOptions,
  variantMatrix,
  tierQuickPricing,
  watchedSku,
  watchedRawStock,
  watchedRawMaxQty,
}) => {
  if (colorOptions.length === 0 && sortedTierOptions.length === 0) return [];
  const cols = colorOptions.length > 0 ? colorOptions : [{ name: '', hex: '' }];
  const tiers = sortedTierOptions.length > 0 ? sortedTierOptions : [{ name: '' }];

  const usedSkus = new Set();
  const rows = [];

  cols.forEach((colObj) => {
    tiers.forEach((tierObj) => {
      const key = makeComboKey(colObj.name, tierObj.name);
      const saved = variantMatrix[key];
      const quickEntry = tierObj.name
        ? tierQuickPricing[tierObj.name.toLowerCase()]
        : null;
      const manualSku = saved?.skuManual ? String(saved.sku || '').trim().toUpperCase() : '';
      if (manualSku) usedSkus.add(manualSku);
      rows.push({
        key,
        color: colObj.name,
        hex: colObj.hex || (colObj.name ? getSwatchColor(colObj.name) : ''),
        tier: tierObj.name,
        regularPrice:
          saved?.regularPrice !== undefined
            ? saved.regularPrice
            : (quickEntry?.regularPrice ?? ''),
        salePrice:
          saved?.salePrice !== undefined
            ? saved.salePrice
            : (quickEntry?.salePrice ?? ''),
        stock:
          saved?.stock !== undefined
            ? saved.stock
            : (quickEntry?.stock ?? String(watchedRawStock)),
        maxOrderQuantity:
          saved?.maxOrderQuantity !== undefined
            ? saved.maxOrderQuantity
            : (quickEntry?.maxOrderQuantity ?? String(watchedRawMaxQty)),
        skuManual: Boolean(saved?.skuManual),
        savedSku: saved?.sku ?? '',
      });
    });
  });

  return rows.map((row) => ({
    ...row,
    sku: row.skuManual
      ? row.savedSku
      : buildAutoVariantSku(watchedSku, row.color, row.tier, usedSkus),
  }));
};

export const validateVariantsMatrix = ({ variantCombinations, resolvedDefaultTier }) => {
  const primaryKey =
    (resolvedDefaultTier &&
      variantCombinations.find(
        (r) => r.tier.toLowerCase() === resolvedDefaultTier.toLowerCase()
      )?.key) ||
    variantCombinations[0]?.key;

  const nextVariantErrors = {};
  const variantsPayload = [];
  let firstVariantErrorMsg = '';

  const recordVariantError = (key, field, msg) => {
    if (!nextVariantErrors[key]) nextVariantErrors[key] = {};
    if (!nextVariantErrors[key][field]) nextVariantErrors[key][field] = msg;
    if (!firstVariantErrorMsg) firstVariantErrorMsg = msg;
  };

  for (const row of variantCombinations) {
    const regStr = String(row.regularPrice ?? '').trim();
    const saleStr = String(row.salePrice ?? '').trim();
    const stockStr = String(row.stock ?? '').trim();
    const maxQtyStr = String(row.maxOrderQuantity ?? '').trim();
    const skuStr = String(row.sku ?? '').trim().toUpperCase();
    const label = [row.color, row.tier].filter(Boolean).join(' · ');

    const regPrice = POSITIVE_PRICE_REGEX.test(regStr) ? Number(regStr) : NaN;
    const sPrice = POSITIVE_PRICE_REGEX.test(saleStr) ? Number(saleStr) : NaN;
    const rowStock = WHOLE_NUMBER_REGEX.test(stockStr) ? Number(stockStr) : NaN;
    const rowMaxQty =
      maxQtyStr === '' ? 5 : WHOLE_NUMBER_REGEX.test(maxQtyStr) ? Number(maxQtyStr) : NaN;

    if (!Number.isFinite(regPrice) || regPrice <= 0) {
      recordVariantError(
        row.key,
        'regularPrice',
        `${label}: MRP must be a valid number greater than ₹0`
      );
    }
    if (!Number.isFinite(sPrice) || sPrice <= 0) {
      recordVariantError(
        row.key,
        'salePrice',
        `${label}: Selling price must be a valid number greater than ₹0`
      );
    } else if (Number.isFinite(regPrice) && regPrice > 0 && sPrice > regPrice) {
      recordVariantError(
        row.key,
        'salePrice',
        `${label}: Selling price cannot be greater than MRP`
      );
    }
    if (!Number.isInteger(rowStock) || rowStock < 0) {
      recordVariantError(
        row.key,
        'stock',
        `${label}: Stock quantity must be 0 or a positive whole number`
      );
    }
    if (!Number.isInteger(rowMaxQty) || rowMaxQty < 1 || rowMaxQty > 20) {
      recordVariantError(
        row.key,
        'maxOrderQuantity',
        `${label}: Max Qty Per Order must be a whole number between 1 and 20`
      );
    }
    if (skuStr && !SKU_REGEX.test(skuStr)) {
      recordVariantError(
        row.key,
        'sku',
        `${label}: Variant SKU cannot contain special characters`
      );
    }

    if (!nextVariantErrors[row.key]) {
      variantsPayload.push({
        color: row.color,
        tier: row.tier,
        sku: skuStr,
        regularPrice: regPrice,
        salePrice: sPrice,
        stock: rowStock,
        maxOrderQuantity: rowMaxQty,
        isFeatured: row.key === primaryKey,
      });
    }
  }

  return {
    variantsPayload,
    nextVariantErrors,
    firstVariantErrorMsg,
  };
};

export const buildProductFormDataPayload = ({
  values,
  baseRegularPrice,
  baseSalePrice,
  baseStockNum,
  baseMaxQtyNum,
  baseDescription,
  tierDescriptionsPayload,
  variantsPayload,
  colorOptions,
  gallery,
}) => {
  const formData = new FormData();
  formData.append('name', values.name.trim());
  if (values.sku.trim()) formData.append('sku', values.sku.trim().toUpperCase());
  formData.append('brand', values.brand.trim());
  formData.append('category', values.category);
  formData.append('regularPrice', String(baseRegularPrice));
  formData.append('salePrice', String(baseSalePrice));
  formData.append('stock', String(baseStockNum));
  formData.append('maxOrderQuantity', String(baseMaxQtyNum));
  formData.append('description', baseDescription);
  formData.append('tierDescriptions', JSON.stringify(tierDescriptionsPayload));
  formData.append('isListed', String(Boolean(values.isListed)));
  formData.append('isFeatured', String(Boolean(values.isFeatured)));
  formData.append('variants', JSON.stringify(variantsPayload));
  formData.append(
    'colorMeta',
    JSON.stringify(colorOptions.map((c) => ({ color: c.name, hex: c.hex })))
  );

  const colorRankMap = new Map(
    colorOptions.map((c, idx) => [c.name.toLowerCase(), idx])
  );
  const sortedGallery =
    colorOptions.length > 0
      ? [...gallery].sort((a, b) => {
          const rankA = a.color
            ? (colorRankMap.get(a.color.toLowerCase()) ?? Number.MAX_SAFE_INTEGER)
            : Number.MAX_SAFE_INTEGER;
          const rankB = b.color
            ? (colorRankMap.get(b.color.toLowerCase()) ?? Number.MAX_SAFE_INTEGER)
            : Number.MAX_SAFE_INTEGER;
          return rankA - rankB;
        })
      : gallery;

  const existingUrls = sortedGallery.filter((g) => !g.file).map((g) => g.url);
  let newFileIdx = 0;
  const imageOrder = sortedGallery.map((item) =>
    item.file
      ? { type: 'new', index: newFileIdx++, color: item.color || '' }
      : { type: 'existing', url: item.url, color: item.color || '' }
  );
  formData.append('existingImages', JSON.stringify(existingUrls));
  formData.append('imageOrder', JSON.stringify(imageOrder));

  sortedGallery.forEach((item) => {
    if (item.file) {
      formData.append('images', item.file);
    }
  });

  return formData;
};
