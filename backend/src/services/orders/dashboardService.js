// Dashboard Service: sales chart series (yearly/monthly/weekly) and Top 10 best sellers

import Order from '../../models/Order.js';
import Product from '../../models/Product.js';
import User from '../../models/User.js';

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const VALID_ORDER_MATCH = {
  status: { $nin: ['Cancelled', 'Returned'] },
  paymentStatus: { $ne: 'Failed' },
};

const buildChartSeries = async (filter = 'monthly') => {
  const cleanFilter = String(filter || 'monthly').toLowerCase();
  const now = new Date();

  if (cleanFilter === 'yearly') {
    const startYear = now.getFullYear() - 4;
    const start = new Date(startYear, 0, 1);
    const rows = await Order.aggregate([
      { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start } } },
      {
        $group: {
          _id: { $year: '$createdAt' },
          revenue: { $sum: '$finalTotal' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const yearMap = new Map(rows.map((r) => [Number(r._id), r]));
    return Array.from({ length: 5 }, (_, idx) => {
      const yr = startYear + idx;
      const entry = yearMap.get(yr);
      return {
        label: String(yr),
        revenue: Math.round(entry?.revenue || 0),
        orders: entry?.orders || 0,
      };
    });
  }

  if (cleanFilter === 'weekly') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);

    const rows = await Order.aggregate([
      { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$finalTotal' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const dayMap = new Map(rows.map((r) => [r._id, r]));
    const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + idx);
      const iso = d.toISOString().slice(0, 10);
      const entry = dayMap.get(iso);
      return {
        label: `${DAY_NAMES[d.getDay()]} ${d.getDate()}`,
        revenue: Math.round(entry?.revenue || 0),
        orders: entry?.orders || 0,
      };
    });
  }

  // Default: monthly (current year Jan - Dec)
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const rows = await Order.aggregate([
    { $match: { ...VALID_ORDER_MATCH, createdAt: { $gte: yearStart } } },
    {
      $group: {
        _id: { $month: '$createdAt' },
        revenue: { $sum: '$finalTotal' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const rowMap = new Map(rows.map((r) => [r._id, r]));
  return MONTH_LABELS.map((label, idx) => {
    const entry = rowMap.get(idx + 1);
    return {
      label,
      revenue: Math.round(entry?.revenue || 0),
      orders: entry?.orders || 0,
    };
  });
};

const getCategoryDateMatch = (categoryFilter = 'monthly') => {
  const clean = String(categoryFilter || 'monthly').toLowerCase();
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (clean === 'weekly') {
    start.setDate(start.getDate() - 6);
  } else if (clean === 'yearly') {
    start.setMonth(0, 1);
  } else {
    start.setDate(1);
  }

  return { ...VALID_ORDER_MATCH, createdAt: { $gte: start } };
};

export const getAdminDashboardStats = async ({ filter = 'monthly', categoryFilter = '' }) => {
  const salesItemStage = [
    { $match: getCategoryDateMatch(filter) },
    { $unwind: '$items' },
    { $match: { 'items.status': { $nin: ['Cancelled', 'Returned'] } } },
  ];
  const categoryItemStage = [
    { $match: getCategoryDateMatch(categoryFilter || filter) },
    { $unwind: '$items' },
    { $match: { 'items.status': { $nin: ['Cancelled', 'Returned'] } } },
  ];

  const [
    chartData,
    kpiAgg,
    totalUsers,
    totalProducts,
    topProducts,
    topCategories,
    categoryShare,
    topBrands,
    recentOrders,
    lowStockProducts,
    statusCounts,
  ] = await Promise.all([
    buildChartSeries(filter),
    Order.aggregate([
      { $match: VALID_ORDER_MATCH },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$finalTotal' },
          totalOrders: { $sum: 1 },
        },
      },
    ]),
    User.countDocuments({ role: 'user' }),
    Product.countDocuments({ isDeleted: { $ne: true } }),
    // Top 10 Best Selling Products (filtered by Sales Revenue filter)
    Order.aggregate([
      ...salesItemStage,
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          totalSold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $sort: { totalSold: -1, revenue: -1 } },
      { $limit: 10 },
    ]),
    // Top 10 Best Selling Categories (filtered by Sales Revenue filter)
    Order.aggregate([
      ...salesItemStage,
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'productDoc',
        },
      },
      { $unwind: '$productDoc' },
      {
        $group: {
          _id: '$productDoc.category',
          totalSold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'categoryDoc',
        },
      },
      { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          name: { $ifNull: ['$categoryDoc.name', 'Uncategorized'] },
          totalSold: 1,
          revenue: 1,
        },
      },
      { $sort: { totalSold: -1, revenue: -1 } },
      { $limit: 10 },
    ]),
    // Category Share Coxcomb (filtered by Category Share Week/Month/Year)
    Order.aggregate([
      ...categoryItemStage,
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'productDoc',
        },
      },
      { $unwind: '$productDoc' },
      {
        $group: {
          _id: '$productDoc.category',
          totalSold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'categoryDoc',
        },
      },
      { $unwind: { path: '$categoryDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          name: { $ifNull: ['$categoryDoc.name', 'Uncategorized'] },
          totalSold: 1,
          revenue: 1,
        },
      },
      { $sort: { totalSold: -1, revenue: -1 } },
      { $limit: 10 },
    ]),
    // Top 10 Best Selling Brands (filtered by Sales Revenue filter)
    Order.aggregate([
      ...salesItemStage,
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'productDoc',
        },
      },
      { $unwind: '$productDoc' },
      {
        $group: {
          _id: { $ifNull: ['$productDoc.brand', 'Generic'] },
          totalSold: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.lineTotal' },
        },
      },
      { $match: { _id: { $ne: '' } } },
      {
        $project: {
          _id: 1,
          name: '$_id',
          totalSold: 1,
          revenue: 1,
        },
      },
      { $sort: { totalSold: -1, revenue: -1 } },
      { $limit: 10 },
    ]),
    Order.find({})
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('user', 'name email')
      .select('orderNumber user shippingAddress items finalTotal paymentMethod paymentStatus status createdAt')
      .lean(),
    Product.find({ isDeleted: { $ne: true }, isListed: true, stock: { $lte: 5 } })
      .sort({ stock: 1, updatedAt: -1 })
      .limit(5)
      .select('name sku stock salePrice images')
      .lean(),
    Order.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const orderStatusSummary = statusCounts.reduce((acc, row) => {
    if (row._id) acc[row._id] = row.count;
    return acc;
  }, {});

  return {
    filter,
    kpis: {
      totalRevenue: Math.round(kpiAgg[0]?.totalRevenue || 0),
      totalOrders: kpiAgg[0]?.totalOrders || 0,
      totalUsers,
      totalProducts,
    },
    chartData,
    topProducts,
    topCategories,
    categoryShare,
    topBrands,
    recentOrders,
    lowStockProducts,
    orderStatusSummary,
  };
};