// Admin DashboardPage: filtered sales chart + Top 10 Products, Categories, and Brands

import { useEffect, useState } from 'react';
import { BarChart3, Layers, Package, ShoppingBag, Tag, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';

const formatINR = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

function TopListCard({ title, icon: Icon, items = [] }) {
  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #e5e7eb',
        borderRadius: '12px',
        padding: '16px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
        <Icon size={17} color="#ff5722" />
        <h3 style={{ margin: 0, fontSize: '15px' }}>{title}</h3>
      </div>

      {items.length === 0 ? (
        <p style={{ fontSize: '13px', color: '#6b7280', margin: 0 }}>No sales data yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {items.map((item, idx) => (
            <div
              key={`${item._id}-${idx}`}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                borderRadius: '8px',
                background: '#f9fafb',
                fontSize: '13px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    background: idx < 3 ? '#ff5722' : '#e5e7eb',
                    color: idx < 3 ? '#fff' : '#374151',
                    fontSize: '11px',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {idx + 1}
                </span>
                <span style={{ fontWeight: 600 }}>{item.name}</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 700 }}>{item.totalSold} sold</div>
                <div style={{ fontSize: '11px', color: '#6b7280' }}>{formatINR(item.revenue)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const [filter, setFilter] = useState('monthly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    axiosInstance
      .get('/admin/dashboard', { params: { filter } })
      .then((res) => {
        if (active) setData(res.data);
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
  const maxRevenue = Math.max(1, ...chartData.map((d) => Number(d.revenue || 0)));

  return (
    <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '12px',
        }}
      >
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '14px' }}>
          <div style={{ fontSize: '12px', color: '#6b7280', display: 'flex', gap: '6px', alignItems: 'center' }}>
            <BarChart3 size={14} color="#ff5722" /> Total Revenue
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px' }}>
            {formatINR(kpis.totalRevenue)}
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '14px' }}>
          <div style={{ fontSize: '12px', color: '#6b7280', display: 'flex', gap: '6px', alignItems: 'center' }}>
            <ShoppingBag size={14} color="#ff5722" /> Total Orders
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px' }}>
            {kpis.totalOrders || 0}
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '14px' }}>
          <div style={{ fontSize: '12px', color: '#6b7280', display: 'flex', gap: '6px', alignItems: 'center' }}>
            <Users size={14} color="#ff5722" /> Customers
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px' }}>
            {kpis.totalUsers || 0}
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '14px' }}>
          <div style={{ fontSize: '12px', color: '#6b7280', display: 'flex', gap: '6px', alignItems: 'center' }}>
            <Package size={14} color="#ff5722" /> Products
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px' }}>
            {kpis.totalProducts || 0}
          </div>
        </div>
      </div>

      {/* Sales Chart with Filters */}
      <div
        style={{
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: '12px',
          padding: '18px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '18px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '16px' }}>Sales Revenue Overview</h2>
          <div style={{ display: 'flex', gap: '8px' }}>
            {['weekly', 'monthly', 'yearly'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '999px',
                  border: filter === f ? '1px solid #ff5722' : '1px solid #d1d5db',
                  background: filter === f ? '#fff7f2' : '#fff',
                  color: filter === f ? '#ff5722' : '#374151',
                  fontWeight: 600,
                  fontSize: '12px',
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '10px',
            height: '210px',
            paddingTop: '20px',
            overflowX: 'auto',
          }}
        >
          {chartData.map((bar) => {
            const pct = Math.max(4, Math.round((Number(bar.revenue || 0) / maxRevenue) * 100));
            return (
              <div
                key={bar.label}
                style={{
                  flex: '1 1 40px',
                  minWidth: '36px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  height: '100%',
                  justifyContent: 'flex-end',
                }}
                title={`${bar.label}: ${formatINR(bar.revenue)} (${bar.orders} orders)`}
              >
                <span style={{ fontSize: '10px', color: '#6b7280', marginBottom: '4px' }}>
                  {bar.orders > 0 ? formatINR(bar.revenue) : ''}
                </span>
                <div
                  style={{
                    width: '100%',
                    maxWidth: '38px',
                    height: `${pct}%`,
                    background: 'linear-gradient(180deg, #ff5722 0%, #fb923c 100%)',
                    borderRadius: '6px 6px 0 0',
                    transition: 'height 0.25s ease',
                  }}
                />
                <span style={{ fontSize: '11px', fontWeight: 600, marginTop: '6px', color: '#374151' }}>
                  {bar.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top 10 Best Selling Products, Categories & Brands */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: '16px',
        }}
      >
        <TopListCard title="Best Selling Products (Top 10)" icon={Package} items={data?.topProducts} />
        <TopListCard title="Best Selling Categories (Top 10)" icon={Layers} items={data?.topCategories} />
        <TopListCard title="Best Selling Brands (Top 10)" icon={Tag} items={data?.topBrands} />
      </div>
    </div>
  );
}