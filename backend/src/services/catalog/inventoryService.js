import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import Variant from '../../models/Variant.js';
import ApiError from '../../utils/ApiError.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const listAdminInventory = async ({
  page = 1,
  limit = 15,
  search = '',
  category = 'all',
  stockStatus = 'all',
}) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
  const cleanSearch = typeof search === 'string' ? search.trim() : '';

  const productMatch = { isDeleted: false };
  if (category && category !== 'all' && mongoose.Types.ObjectId.isValid(category)) {
    productMatch.category = new mongoose.Types.ObjectId(category);
  }

  const pipeline = [
    { $match: productMatch },
    {
      $lookup: {
        from: 'categories',
        localField: 'category',
        foreignField: '_id',
        as: 'categoryDoc',
      },
    },
    { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'variants',
        let: { prodId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ['$product', '$$prodId'] },
              isDeleted: false,
            },
          },
          { $sort: { isFeatured: -1, createdAt: 1 } },
        ],
        as: 'variantDocs',
      },
    },
    {
      $project: {
        productId: '$_id',
        productName: '$name',
        productSlug: '$slug',
        brand: '$brand',
        category: {
          _id: '$categoryDoc._id',
          name: '$categoryDoc.name',
        },
        images: '$images',
        colorImages: '$colorImages',
        isListed: '$isListed',
        entries: {
          $cond: {
            if: { $gt: [{ $size: '$variantDocs' }, 0] },
            then: {
              $map: {
                input: '$variantDocs',
                as: 'v',
                in: {
                  variantId: '$$v._id',
                  sku: '$$v.sku',
                  color: '$$v.color',
                  hex: '$$v.hex',
                  tier: '$$v.tier',
                  stock: '$$v.stock',
                  salePrice: '$$v.salePrice',
                  isActive: '$$v.isActive',
                },
              },
            },
            else: [
              {
                variantId: null,
                sku: '$sku',
                color: '',
                hex: '',
                tier: 'Base',
                stock: '$stock',
                salePrice: '$salePrice',
                isActive: '$isListed',
              },
            ],
          },
        },
      },
    },
    { $unwind: '$entries' },
    {
      $project: {
        _id: { $ifNull: ['$entries.variantId', '$productId'] },
        productId: 1,
        variantId: '$entries.variantId',
        productName: 1,
        productSlug: 1,
        brand: 1,
        category: 1,
        image: { $arrayElemAt: ['$images', 0] },
        isListed: 1,
        sku: '$entries.sku',
        color: '$entries.color',
        hex: '$entries.hex',
        tier: '$entries.tier',
        stock: '$entries.stock',
        salePrice: '$entries.salePrice',
      },
    },
  ];

  const postMatch = {};
  if (cleanSearch) {
    const regex = { $regex: escapeRegex(cleanSearch), $options: 'i' };
    postMatch.$or = [
      { productName: regex },
      { brand: regex },
      { sku: regex },
      { color: regex },
      { tier: regex },
    ];
  }

  if (stockStatus === 'in_stock') {
    postMatch.stock = { $gt: 5 };
  } else if (stockStatus === 'low_stock') {
    postMatch.stock = { $gt: 0, $lte: 5 };
  } else if (stockStatus === 'out_of_stock') {
    postMatch.stock = 0;
  }

  if (Object.keys(postMatch).length > 0) {
    pipeline.push({ $match: postMatch });
  }

  const skip = (parsedPage - 1) * parsedLimit;
  pipeline.push(
    { $sort: { stock: 1, productName: 1, tier: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: parsedLimit }],
        summary: [
          {
            $group: {
              _id: null,
              totalSkus: { $sum: 1 },
              totalUnits: { $sum: '$stock' },
              lowStockCount: {
                $sum: {
                  $cond: [{ $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', 5] }] }, 1, 0],
                },
              },
              outOfStockCount: {
                $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] },
              },
            },
          },
        ],
      },
    }
  );

  const [aggregated] = await Product.aggregate(pipeline);
  const items = aggregated?.items || [];
  const rawSummary = aggregated?.summary?.[0];
  const totalItems = rawSummary?.totalSkus || 0;

  return {
    inventory: items,
    stats: {
      totalSkus: totalItems,
      totalUnits: rawSummary?.totalUnits || 0,
      lowStock: rawSummary?.lowStockCount || 0,
      outOfStock: rawSummary?.outOfStockCount || 0,
    },
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(totalItems / parsedLimit) || 1,
      totalItems,
      limit: parsedLimit,
      showingFrom: totalItems === 0 ? 0 : skip + 1,
      showingTo: Math.min(skip + parsedLimit, totalItems),
    },
  };
};

export const updateInventoryStock = async ({
  productId,
  variantId = null,
  stock,
}) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ApiError(400, 'Invalid Product ID');
  }

  const numericStock = Number(stock);
  if (!Number.isInteger(numericStock) || numericStock < 0 || numericStock > 100000) {
    throw new ApiError(400, 'Stock must be a whole number between 0 and 100,000');
  }

  const product = await Product.findOne({ _id: productId, isDeleted: false });
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  if (variantId && mongoose.Types.ObjectId.isValid(variantId)) {
    const variant = await Variant.findOneAndUpdate(
      { _id: variantId, product: product._id, isDeleted: false },
      { $set: { stock: numericStock } },
      { new: true }
    ).lean();

    if (!variant) {
      throw new ApiError(404, 'Variant not found');
    }

    const allVariants = await Variant.find({
      product: product._id,
      isDeleted: false,
    })
      .select('stock')
      .lean();

    const totalProductStock = allVariants.reduce(
      (sum, v) => sum + Math.max(0, Number(v.stock) || 0),
      0
    );
    product.stock = totalProductStock;
    await product.save();

    return {
      productId: product._id,
      variantId: variant._id,
      stock: variant.stock,
      totalProductStock,
    };
  }

  product.stock = numericStock;
  await product.save();

  return {
    productId: product._id,
    variantId: null,
    stock: product.stock,
    totalProductStock: product.stock,
  };
};