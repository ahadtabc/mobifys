import Product from '../models/Product.js';
import Category from '../models/Category.js';
import ApiError from '../utils/ApiError.js';
import { uploadToS3, deleteFromS3 } from './s3Service.js';
import { validateProductPayload } from '../validators/productValidator.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const listAdminProducts = async ({
  page = 1,
  limit = 10,
  search = '',
  category = 'all',
  stockStatus = 'all',
}) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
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

  const skip = (parsedPage - 1) * parsedLimit;

  const [totalProducts, products] = await Promise.all([
    Product.countDocuments(query),
    Product.find(query)
      .populate('category', 'name slug isListed')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
  ]);

  const totalPages = Math.ceil(totalProducts / parsedLimit) || 1;

  return {
    products,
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
    throw new ApiError(404, 'Product not found');
  }
  return product;
};

export const createAdminProduct = async ({ body, files = [] }) => {
  const validated = validateProductPayload(body, { partial: false });

  const categoryExists = await Category.findOne({
    _id: validated.category,
    isDeleted: false,
  })
    .select('_id')
    .lean();

  if (!categoryExists) {
    throw new ApiError(404, 'Selected category does not exist');
  }

  if (!Array.isArray(files) || files.length < 3) {
    throw new ApiError(400, 'Please upload at least 3 cropped product images');
  }

  const uploadedUrls = await Promise.all(
    files.map((file) => uploadToS3(file, 'products'))
  );

  return Product.create({
    ...validated,
    images: uploadedUrls,
  });
};

export const updateAdminProduct = async ({ productId, body, files = [] }) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(404, 'Product not found');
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
      throw new ApiError(404, 'Selected category does not exist');
    }
  }

  const nextRegular = validated.regularPrice ?? product.regularPrice;
  const nextSale = validated.salePrice ?? product.salePrice;
  if (nextSale > nextRegular) {
    throw new ApiError(400, 'Sale price cannot exceed Regular price (MRP)');
  }

  let retainedImages = product.images;
  if (body.existingImages !== undefined) {
    try {
      const parsed =
        typeof body.existingImages === 'string'
          ? JSON.parse(body.existingImages)
          : body.existingImages;
      if (Array.isArray(parsed)) {
        retainedImages = parsed.filter((url) => product.images.includes(url));
      }
    } catch {
      throw new ApiError(400, 'Invalid existingImages payload');
    }
  }

  const newUploadedUrls = files.length
    ? await Promise.all(files.map((file) => uploadToS3(file, 'products')))
    : [];

  let finalImages = [...retainedImages, ...newUploadedUrls];
  if (body.imageOrder !== undefined) {
    try {
      const parsedOrder =
        typeof body.imageOrder === 'string'
          ? JSON.parse(body.imageOrder)
          : body.imageOrder;

      if (Array.isArray(parsedOrder)) {
        const ordered = [];
        const usedExisting = new Set();
        const usedNew = new Set();

        for (const entry of parsedOrder) {
          if (entry?.type === 'existing' && typeof entry.url === 'string') {
            if (retainedImages.includes(entry.url) && !usedExisting.has(entry.url)) {
              usedExisting.add(entry.url);
              ordered.push(entry.url);
            }
          } else if (entry?.type === 'new' && Number.isInteger(entry.index)) {
            const uploadedUrl = newUploadedUrls[entry.index];
            if (uploadedUrl && !usedNew.has(entry.index)) {
              usedNew.add(entry.index);
              ordered.push(uploadedUrl);
            }
          }
        }

        if (ordered.length > 0) {
          finalImages = ordered;
        }
      }
    } catch {
      await Promise.all(newUploadedUrls.map((url) => deleteFromS3(url).catch(() => {})));
      throw new ApiError(400, 'Invalid imageOrder payload');
    }
  }
  if (finalImages.length < 3) {
    await Promise.all(newUploadedUrls.map((url) => deleteFromS3(url).catch(() => {})));
    throw new ApiError(400, 'Product must have at least 3 images');
  }

  const removedUrls = product.images.filter((url) => !finalImages.includes(url));
  await Promise.all(removedUrls.map((url) => deleteFromS3(url).catch(() => {})));

  Object.assign(product, validated);
  product.images = finalImages;
  await product.save();

  return product;
};

export const toggleAdminProductStatus = async (productId) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  product.isListed = !product.isListed;
  await product.save();
  return product;
};

export const softDeleteAdminProduct = async (productId) => {
  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  product.isDeleted = true;
  product.isListed = false;
  await product.save();
};