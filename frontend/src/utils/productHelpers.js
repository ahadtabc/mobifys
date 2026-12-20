// Shared Product & Variant Helpers: resolve variant imagery and defaults

export const getColorGroupImage = (product, color) => {
  const cleanColor = String(color || '').trim().toLowerCase();
  if (cleanColor && Array.isArray(product?.colorImages)) {
    const matchedGroup = product.colorImages.find(
      (g) => String(g?.color || '').trim().toLowerCase() === cleanColor
    );
    if (matchedGroup?.images?.[0]) {
      return matchedGroup.images[0];
    }
  }
  return '';
};

export const getVariantImage = (product, variant) =>
  getColorGroupImage(product, variant?.color) || product?.images?.[0] || '';

export const getDefaultVariant = (product) => {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  if (variants.length === 0) return null;
  return (
    variants.find(
      (v) => v.isActive !== false && v.isFeatured && (v.stock ?? product.stock ?? 0) > 0
    ) ||
    variants.find((v) => v.isActive !== false && (v.stock ?? 0) > 0) ||
    variants.find((v) => v.isActive !== false) ||
    variants[0]
  );
};

export const getAvailableProductStock = (product) => {
  if (!product) return 0;
  const variants = Array.isArray(product.variants) ? product.variants : [];
  if (variants.length > 0) {
    const activeVariants = variants.filter((v) => v && v.isActive !== false);
    if (activeVariants.length === 0) return 0;
    const featuredInStock = activeVariants.find(
      (v) => v.isFeatured && Number(v.stock ?? 0) > 0
    );
    if (featuredInStock) return Number(featuredInStock.stock);
    const anyInStock = activeVariants.find((v) => Number(v.stock ?? 0) > 0);
    if (anyInStock) return Number(anyInStock.stock);
    return 0;
  }
  return Number(product.stock ?? product.quantity ?? 0);
};
