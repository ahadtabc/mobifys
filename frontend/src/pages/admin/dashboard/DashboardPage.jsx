// Admin DashboardPage: Mobifys Signature Bento Wave + 20-Variant Top-10 Section

import { useEffect, useState } from 'react';
import { BarChart3, Package, ShoppingBag, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import { AnimatedRevenueChart } from './AnimatedCharts';
import CategoryShareCard from './CategoryShareCard';
import RecentOrdersSection from './RecentOrdersSection';
import Top10Section from './Top10Section';
import '@/styles/pages/admin/dashboard/DashboardPage.css';

const formatINR = (v) => `â‚¹${Number(v || 0).toLocaleString('en-IN')}`;

export default function DashboardPage() {
  const [filter, setFilter] = useState('monthly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const handleFilterChange = (nextFilter) => {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
  };

  useEffect(() => {
    let active = true;
    axiosInstance
      .get('/admin/dashboard', { params: { filter } })
      .then((res) => {
        if (active) {
          setData(res.data);
        }
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  if (loading && !data) {
    return <TimelessLoader section label="Loading dashboard analytics..." />;
  }

  const kpis = data?.kpis || {};
  const chartData = data?.chartData || [];

  const kpiCards = [
    { label: 'Total Revenue', value: formatINR(kpis.totalRevenue), icon: BarChart3, tone: 'revenue' },
    { label: 'Total Orders', value: kpis.totalOrders || 0, icon: ShoppingBag, tone: 'orders' },
    { label: 'Customers', value: kpis.totalUsers || 0, icon: Users, tone: 'customers' },
    { label: 'Products', value: kpis.totalProducts || 0, icon: Package, tone: 'products' },
  ];

  return (
    <div className="dash-shell">
      <div className="page-header">
        <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>
          Dashboard Overview
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b' }}>
          Monitor Mobifys sales velocity, category share, and top-performing products.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="dash-kpi-grid">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="dash-stat-card"
              style={{ animationDelay: `${idx * 55}ms` }}
            >
              <div className={`dash-stat-icon ${kpi.tone}`}>
                <Icon size={20} />
              </div>
              <div className="dash-stat-content">
                <span className="dash-stat-label">{kpi.label}</span>
                <span className="dash-stat-value">{kpi.value}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bento Graphs */}
      <div className="dash-charts-bento">
        <div
          className="dash-card"
          style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '12px',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '16px', color: '#0f172a' }}>
                Sales Revenue
              </h2>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                Hover over graph points for live breakdown
              </span>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              {['weekly', 'monthly', 'yearly'].map((f) => {
                const active = filter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handleFilterChange(f)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '999px',
                      border: active ? '1px solid #ff5722' : '1px solid #e2e8f0',
                      background: active ? '#ff5722' : '#ffffff',
                      color: active ? '#ffffff' : '#64748b',
                      fontWeight: 600,
                      fontSize: '12px',
                      textTransform: 'capitalize',
                      cursor: 'pointer',
                    }}
                  >
                    {f}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatedRevenueChart chartData={chartData} />
        </div>

        <CategoryShareCard categories={data?.topCategories || []} />
      </div>

      {/* Recent Orders & Operational Options Below Sales Revenue & Category Share */}
      <RecentOrdersSection
        recentOrders={data?.recentOrders}
        lowStockProducts={data?.lowStockProducts}
        orderStatusSummary={data?.orderStatusSummary}
      />

      {/* Top 10 Section Below Graphs (20 Variants Preview) */}
      <Top10Section
        topProducts={data?.topProducts}
        topCategories={data?.topCategories}
        topBrands={data?.topBrands}
      />
    </div>
  );
}
