// Product Service: manage admin catalog products, media, and variants

import Product from '../../models/Product.js';
import Category from '../../models/Category.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';
import { PRODUCT_MESSAGES } from '../../constants/messages.js';
import { uploadToR2, deleteFromR2 } from '../common/r2Service.js';
import { validateProductPayload } from '../../validators/productValidator.js';
import {
  attachVariantsToProduct,
  attachVariantsToProducts,
  softDeleteVariantsForProduct,
  syncProductSummaryFromVariants,
  syncProductVariants,
} from './variantService.js';
import { escapeRegex, parsePagination } from '../../utils/queryHelpers.js';
import { invalidateStorefrontCatalogCache } from '../../utils/memoryCache.js';

// --- Read ---
export const listAdminProducts = async ({
  page = 1,
  limit = 10,
  search = '',
  category = 'all',
  stockStatus = 'all',
}) => {
  const { page: parsedPage, limit: parsedLimit, skip } = parsePagination(page, limit, 100);
  const cleanSearch = typeof search === 'string' ? search.trim() : '';

  const query = { isDeleted: false };

  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    query.$or = [{ name: regex }, { brand: regex }, { sku: regex }];
  }

  if (category && category !== 'all') {
    query.category = category;
  }

  if (stockStatus === 'in_stock') {
    query.stock = { $gt: 5 };
  } else if (stockStatus === 'low_stock') {
    query.stock = { $gt: 0, $lte: 5 };
  } else if (stockStatus === 'out_of_stock') {
    query.stock = 0;
  }

  const [totalProducts, products] = await Promise.all([
    Product.countDocuments(query),
    Product.find(query)
      .populate('category', 'name slug isListed')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
  ]);

  const productsWithVariants = await attachVariantsToProducts(products);
  const totalPages = Math.ceil(totalProducts / parsedLimit) || 1;

  return {
    products: productsWithVariants,
    pagination: {
      currentPage: parsedPage,
      totalPages,
      totalProducts,
      limit: parsedLimit,
      showingFrom: totalProducts === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalProducts),
    },
  };
};

export const getAdminProductById = async (productId) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false })
    .populate('category', 'name slug')
    .lean();

  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, PRODUCT_MESSAGES.NOT_FOUND);
  }
  return attachVariantsToProduct(product);
};

// --- Media Helpers ---
const parseJsonPayload = (value, fieldLabel) => {
  if (value === undefined) return undefined;
  try {
    return typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, PRODUCT_MESSAGES.invalidPayload(fieldLabel));
  }
};

const resolveProductMedia = async ({ body, files = [], currentImages = [] }) => {
  let retainedImages = [...currentImages];
  const parsedExisting = parseJsonPayload(body.existingImages, 'existingImages');
  if (Array.isArray(parsedExisting)) {
    retainedImages = parsedExisting.filter((url) => currentImages.includes(url));
  }

  const newUploadedUrls = files.length
    ? await Promise.all(files.map((file) => uploadToR2(file, 'products')))
    : [];

  let orderedEntries = [
    ...retainedImages.map((url) => ({ url, color: '' })),
    ...newUploadedUrls.map((url) => ({ url, color: '' })),
  ];

  const parsedOrder = parseJsonPayload(body.imageOrder, 'imageOrder');
  if (Array.isArray(parsedOrder)) {
    const ordered = [];
    const usedExisting = new Set();
    const usedNew = new Set();

    for (const entry of parsedOrder) {
      const entryColor = typeof entry?.color === 'string' ? entry.color.trim() : '';
      if (entry?.type === 'existing' && typeof entry.url === 'string') {
        if (retainedImages.includes(entry.url) && !usedExisting.has(entry.url)) {
          usedExisting.add(entry.url);
          ordered.push({ url: entry.url, color: entryColor });
        }
      } else if (entry?.type === 'new' && Number.isInteger(entry.index)) {
        const uploadedUrl = newUploadedUrls[entry.index];
        if (uploadedUrl && !usedNew.has(entry.index)) {
          usedNew.add(entry.index);
          ordered.push({ url: uploadedUrl, color: entryColor });
        }
      }
    }

    if (ordered.length > 0) {
      orderedEntries = ordered;
    }
  }

  const finalImages = orderedEntries.map((item) => item.url);
  if (finalImages.length < 3) {
    await Promise.all(newUploadedUrls.map((url) => deleteFromR2(url).catch(() => {})));
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, PRODUCT_MESSAGES.MIN_IMAGES_REQUIRED);
  }

  const parsedColorMeta = parseJsonPayload(body.colorMeta, 'colorMeta');
  const colorGroupMap = new Map();

  if (Array.isArray(parsedColorMeta)) {
    parsedColorMeta.forEach((meta) => {
      const colorName = typeof meta?.color === 'string' ? meta.color.trim() : '';
      if (!colorName) return;
      const key = colorName.toLowerCase();
      if (!colorGroupMap.has(key)) {
        colorGroupMap.set(key, {
          color: colorName,
          hex: typeof meta?.hex === 'string' ? meta.hex.trim() : '',
          images: [],
        });
      }
    });
  }

  orderedEntries.forEach(({ url, color }) => {
    if (!color) return;
    const key = color.toLowerCase();
    if (!colorGroupMap.has(key)) {
      colorGroupMap.set(key, { color, hex: '', images: [] });
    }
    colorGroupMap.get(key).images.push(url);
  });

  return {
    finalImages,
    colorImages: Array.from(colorGroupMap.values()),
    newUploadedUrls,
  };
};

// --- Create ---
export const createAdminProduct = async ({ body, files = [] }) => {
  const validated = validateProductPayload(body, { partial: false });

  const categoryExists = await Category.findOne({
    _id: validated.category,
    isDeleted: false,
  })
    .select('_id')
    .lean();

  if (!categoryExists) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, PRODUCT_MESSAGES.CATEGORY_NOT_FOUND);
  }

  const { variants: validatedVariants = [], ...productFields } = validated;

  const { finalImages, colorImages, newUploadedUrls } = await resolveProductMedia({
    body,
    files,
    currentImages: [],
  });

  let product = null;
  try {
    product = await Product.create({
      ...productFields,
      images: finalImages,
      colorImages,
    });

    const savedVariants = await syncProductVariants({
      productId: product._id,
      baseSku: product.sku,
      variants: validatedVariants,
      colorImages,
    });
    await syncProductSummaryFromVariants(product._id);
    const refreshedProduct = await Product.findById(product._id).lean();
    return {
      ...(refreshedProduct || product.toObject()),
      variants: savedVariants,
    };
  } catch (error) {
    if (product?._id) {
      await Product.deleteOne({ _id: product._id }).catch(() => {});
    }
    await Promise.all(newUploadedUrls.map((url) => deleteFromR2(url).catch(() => {})));
    throw error;
  } finally {
    if (product?._id) {
      invalidateStorefrontCatalogCache({
        scope: 'product',
        productIds: [String(product._id)],
      });
    }
  }
};

// --- Update ---
export const updateAdminProduct = async ({ productId, body, files = [] }) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, PRODUCT_MESSAGES.NOT_FOUND);
  }

  const validated = validateProductPayload(body, { partial: true });

  if (validated.category) {
    const categoryExists = await Category.findOne({
      _id: validated.category,
      isDeleted: false,
    })
      .select('_id')
      .lean();
    if (!categoryExists) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, PRODUCT_MESSAGES.CATEGORY_NOT_FOUND);
    }
  }

  const nextRegular = validated.regularPrice ?? product.regularPrice;
  const nextSale = validated.salePrice ?? product.salePrice;
  if (nextSale > nextRegular) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, PRODUCT_MESSAGES.SALE_EXCEEDS_MRP);
  }

  const previousImages = [...(product.images || [])];
  const previousColorImages = [...(product.colorImages || [])];

  const { finalImages, colorImages, newUploadedUrls } = await resolveProductMedia({
    body,
    files,
    currentImages: previousImages,
  });

  const { variants: validatedVariants, ...productFields } = validated;
  let productSaved = false;

  try {
    Object.assign(product, productFields);
    product.images = finalImages;
    product.colorImages = colorImages;
    await product.save();
    productSaved = true;

    let savedVariants;
    if (validatedVariants !== undefined) {
      savedVariants = await syncProductVariants({
        productId: product._id,
        baseSku: product.sku,
        variants: validatedVariants,
        colorImages,
      });
      await Product.collection.updateOne(
        { _id: product._id },
        { $unset: { variants: '' } }
      );
      await syncProductSummaryFromVariants(product._id);
    }

    // Delete replaced/removed images only after all DB updates succeed.
    const removedUrls = previousImages.filter((url) => !finalImages.includes(url));
    await Promise.all(removedUrls.map((url) => deleteFromR2(url).catch(() => {})));

    invalidateStorefrontCatalogCache({
      scope: 'product',
      productIds: [String(product._id)],
    });

    if (validatedVariants !== undefined) {
      const refreshedProduct = await Product.findById(product._id).lean();
      return {
        ...(refreshedProduct || product.toObject()),
        variants: savedVariants,
      };
    }

    return attachVariantsToProduct(product.toObject());
  } catch (error) {
    if (productSaved) {
      await Product.updateOne(
        { _id: product._id },
        { $set: { images: previousImages, colorImages: previousColorImages } }
      ).catch(() => {});
    }
    await Promise.all(newUploadedUrls.map((url) => deleteFromR2(url).catch(() => {})));
    throw error;
  }
};

export const toggleAdminProductStatus = async (productId) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, PRODUCT_MESSAGES.NOT_FOUND);
  }

  product.isListed = !product.isListed;
  await product.save();
  invalidateStorefrontCatalogCache({
    scope: 'product',
    productIds: [String(product._id)],
  });
  return product;
};

// --- Delete ---
export const softDeleteAdminProduct = async (productId) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, PRODUCT_MESSAGES.NOT_FOUND);
  }

  product.isDeleted = true;
  product.isListed = false;
  await product.save();
  await softDeleteVariantsForProduct(product._id);
  invalidateStorefrontCatalogCache({
    scope: 'product',
    productIds: [String(product._id)],
  });
};