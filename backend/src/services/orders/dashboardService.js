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
    const start = new Date(now.getFullYear() - 4, 0, 1);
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

    return rows.map((r) => ({
      label: String(r._id),
      revenue: Math.round(r.revenue || 0),
      orders: r.orders || 0,
    }));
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

    return rows.map((r) => ({
      label: r._id,
      revenue: Math.round(r.revenue || 0),
      orders: r.orders || 0,
    }));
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

export const getAdminDashboardStats = async ({ filter = 'monthly' }) => {
  const activeItemStage = [
    { $match: VALID_ORDER_MATCH },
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
    topBrands,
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
    // Top 10 Best Selling Products
    Order.aggregate([
      ...activeItemStage,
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
    // Top 10 Best Selling Categories
    Order.aggregate([
      ...activeItemStage,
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
    // Top 10 Best Selling Brands
    Order.aggregate([
      ...activeItemStage,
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
  ]);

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
    topBrands,
  };
};