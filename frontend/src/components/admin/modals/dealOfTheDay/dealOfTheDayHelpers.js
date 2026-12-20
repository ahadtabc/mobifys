// Deal of the Day Helpers: variant resolution, image pickers, countdown presets, and status labels

import { resolveColorHex } from '@/utils/colorSwatches';
import { getColorGroupImage, getDefaultVariant } from '@/utils/productHelpers';

export const buildVariantFieldsForProduct = (product, variant = undefined) => {
  const targetVariant = variant === undefined ? getDefaultVariant(product) : variant;

  if (!targetVariant) {
    const regular = Number(product?.regularPrice || 0);
    const sale = Number(product?.salePrice || regular || 0);
    const discount =
      regular > sale && regular > 0 ? Math.round(((regular - sale) / regular) * 100) : 0;

    return {
      variantId: '',
      variantColor: '',
      variantTier: '',
      variantHex: '',
      image: product?.images?.[0] || '',
      regularPrice: regular,
      dealPrice: sale ? String(sale) : '',
      discountPercentage: String(discount),
    };
  }

  const color = String(targetVariant.color || '').trim();
  const tier = String(targetVariant.tier || '').trim();
  const hex =
    targetVariant.hex ||
    product?.colorImages?.find(
      (g) => String(g?.color || '').trim().toLowerCase() === color.toLowerCase()
    )?.hex ||
    (color ? resolveColorHex(color) : '');
  const regular = Number(targetVariant.regularPrice || product?.regularPrice || 0);
  const sale = Number(targetVariant.salePrice || product?.salePrice || regular || 0);
  const discount =
    regular > sale && regular > 0 ? Math.round(((regular - sale) / regular) * 100) : 0;
  const image = getColorGroupImage(product, color) || product?.images?.[0] || '';

  return {
    variantId: targetVariant._id || '',
    variantColor: color,
    variantTier: tier,
    variantHex: hex,
    image,
    regularPrice: regular,
    dealPrice: sale ? String(sale) : '',
    discountPercentage: String(discount),
  };
};

export const getAvailableColors = (product) => {
  if (!product) return [];
  const map = new Map();
  (product.variants || []).forEach((v) => {
    const color = String(v?.color || '').trim();
    if (!color) return;
    const key = color.toLowerCase();
    if (!map.has(key)) {
      const groupHex = product.colorImages?.find(
        (g) => String(g?.color || '').trim().toLowerCase() === key
      )?.hex;
      map.set(key, { color, hex: v?.hex || groupHex || resolveColorHex(color) });
    }
  });
  return Array.from(map.values());
};

export const getAvailableImages = (product, selectedColor, hasVariant) => {
  if (!product) return [];
  const urls = [];
  const pushUnique = (url) => {
    if (url && !urls.includes(url)) urls.push(url);
  };

  if (hasVariant && selectedColor) {
    const match = (product.colorImages || []).find(
      (g) => String(g?.color || '').trim().toLowerCase() === selectedColor.toLowerCase()
    );
    (match?.images || []).forEach(pushUnique);
    if (urls.length > 0) return urls;
  }

  (product.images || []).forEach(pushUnique);
  return urls;
};

export const toLocalInputValue = (dateInput) => {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

export const createDefaultDealForm = (productsList = []) => {
  const firstProduct = productsList[0] || null;
  const now = new Date();
  const ends = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const variantFields = buildVariantFieldsForProduct(firstProduct);

  return {
    product: firstProduct?._id || '',
    variantId: variantFields.variantId,
    variantColor: variantFields.variantColor,
    variantTier: variantFields.variantTier,
    variantHex: variantFields.variantHex,
    image: variantFields.image,
    badgeText: 'Deal of the Day',
    headline: '',
    description: '',
    dealPrice: variantFields.dealPrice,
    discountPercentage: variantFields.discountPercentage,
    ctaText: 'Grab Deal Now',
    startsAt: toLocalInputValue(now),
    endsAt: toLocalInputValue(ends),
    sortOrder: '0',
    isActive: true,
  };
};

export const getDealStatus = (deal, nowMs) => {
  if (!deal.isActive) return { label: 'Paused', cls: 'paused' };
  const ends = new Date(deal.endsAt).getTime();
  const starts = deal.startsAt ? new Date(deal.startsAt).getTime() : 0;
  if (ends <= nowMs) return { label: 'Expired', cls: 'expired' };
  if (starts > nowMs) return { label: 'Scheduled', cls: 'paused' };
  return { label: 'Live', cls: 'live' };
};

export const computeEndsAtFromPreset = (startsAt, hours) => {
  const base = startsAt ? new Date(startsAt) : new Date();
  const startMs = Number.isNaN(base.getTime()) ? Date.now() : base.getTime();
  return toLocalInputValue(new Date(startMs + hours * 60 * 60 * 1000));
};
