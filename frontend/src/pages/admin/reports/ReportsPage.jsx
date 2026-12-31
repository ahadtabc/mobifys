// Admin ReportsPage: filter sales by Daily/Weekly/Monthly/Yearly/Custom and download PDF/Excel

import { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, FileText, ShoppingBag, Tag, Ticket } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import MobifysDatePicker from '@/components/common/MobifysDatePicker';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

export default function ReportsPage() {
  const [range, setRange] = useState('daily');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState('');

  const fetchReport = useCallback(
    async (selectedRange = range, customStart = startDate, customEnd = endDate) => {
      if (selectedRange === 'custom' && (!customStart || !customEnd)) {
        return;
      }
      try {
        setLoading(true);
        const params = { range: selectedRange };
        if (selectedRange === 'custom') {
          params.startDate = customStart;
          params.endDate = customEnd;
        }
        const { data } = await axiosInstance.get('/admin/reports', { params });
        setReport(data);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load sales report');
      } finally {
        setLoading(false);
      }
    },
    [range, startDate, endDate]
  );

  useEffect(() => {
    if (range === 'custom') return undefined;
    const timer = setTimeout(() => {
      fetchReport(range);
    }, 0);
    return () => clearTimeout(timer);
  }, [range, fetchReport]);

  const handleDownload = async (format) => {
    if (range === 'custom' && (!startDate || !endDate)) {
      return toast.error('Select start and end dates first');
    }
    try {
      setDownloading(format);
      const params = { range };
      if (range === 'custom') {
        params.startDate = startDate;
        params.endDate = endDate;
      }
      const { data } = await axiosInstance.get(`/admin/reports/${format}`, {
        params,
        responseType: 'blob',
      });
      const ext = format === 'pdf' ? 'pdf' : 'xlsx';
      const url = window.URL.createObjectURL(new Blob([data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `mobifys-sales-report-${range}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded ${ext.toUpperCase()} report`);
    } catch {
      toast.error(`Failed to download ${format.toUpperCase()} report`);
    } finally {
      setDownloading('');
    }
  };

  const summary = report?.summary || {};
  const orders = report?.orders || [];

  return (
    <div style={{ padding: '0 0 20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header & Download Buttons */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <BarChart3 size={22} color="#ff5722" />
          <div>
            <h1 style={{ margin: 0, fontSize: '20px' }}>Sales Reports</h1>
            <p style={{ margin: 0, fontSize: '13px', color: '#6b7280' }}>
              Analyze sales, discounts, coupon deductions, and export PDF/Excel.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={() => handleDownload('pdf')}
            disabled={Boolean(downloading)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #d1d5db',
              background: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <FileText size={15} color="#dc2626" />
            {downloading === 'pdf' ? 'Exporting...' : 'Download PDF'}
          </button>

          <button
            type="button"
            onClick={() => handleDownload('excel')}
            disabled={Boolean(downloading)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#16a34a',
              color: '#fff',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <FileSpreadsheet size={15} />
            {downloading === 'excel' ? 'Exporting...' : 'Download Excel'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div
        style={{
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: '12px',
          padding: '14px',
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        {['daily', 'weekly', 'monthly', 'yearly', 'custom'].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setRange(preset)}
            style={{
              padding: '7px 14px',
              borderRadius: '999px',
              border: range === preset ? '1px solid #ff5722' : '1px solid #d1d5db',
              background: range === preset ? '#fff7f2' : '#fff',
              color: range === preset ? '#ff5722' : '#374151',
              fontWeight: 600,
              fontSize: '12.5px',
              textTransform: 'capitalize',
              cursor: 'pointer',
            }}
          >
            {preset}
          </button>
        ))}

        {range === 'custom' && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <MobifysDatePicker
              id="report-start-date"
              value={startDate}
              onChange={(val) => setStartDate(val)}
              max={endDate || undefined}
              placeholder="Start date"
              variant="toolbar"
              ariaLabel="Start date"
            />
            <span style={{ fontSize: '12.5px', color: '#6b7280', fontWeight: 600 }}>to</span>
            <MobifysDatePicker
              id="report-end-date"
              value={endDate}
              onChange={(val) => setEndDate(val)}
              min={startDate || undefined}
              placeholder="End date"
              variant="toolbar"
              ariaLabel="End date"
            />
            <button
              type="button"
              onClick={() => fetchReport('custom', startDate, endDate)}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#ff5722',
                color: '#fff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Download size={13} style={{ marginRight: '4px', verticalAlign: '-2px' }} />
              Apply
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <TimelessLoader section label="Generating sales report..." />
      ) : (
        <>
          {/* Summary Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '16px',
            }}
          >
            {[
              {
                label: 'Overall Sales Count',
                value: summary.overallSalesCount || 0,
                icon: ShoppingBag,
                bg: '#fff7ed',
                border: '#fed7aa',
                color: '#ff5722',
              },
              {
                label: 'Total Order Amount',
                value: formatINR(summary.totalOrderAmount),
                icon: BarChart3,
                bg: '#ecfdf5',
                border: '#a7f3d0',
                color: '#059669',
              },
              {
                label: 'Overall Discount',
                value: formatINR(summary.totalDiscount),
                icon: Tag,
                bg: '#eff6ff',
                border: '#bfdbfe',
                color: '#2563eb',
              },
              {
                label: 'Coupon Deductions',
                value: formatINR(summary.totalCouponDeduction),
                icon: Ticket,
                bg: '#f5f3ff',
                border: '#ddd6fe',
                color: '#7c3aed',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    padding: '16px 18px',
                    background: '#fff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                  }}
                >
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '12px',
                      background: card.bg,
                      border: `1px solid ${card.border}`,
                      color: card.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={20} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: '#64748b' }}>
                      {card.label}
                    </span>
                    <span style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2 }}>
                      {card.value}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Orders Table */}
          <div
            style={{
              background: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: '12px',
              overflowX: 'auto',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f9fafb', textAlign: 'left', borderBottom: '1px solid #e5e7eb' }}>
                  <th style={{ padding: '12px' }}>Order #</th>
                  <th style={{ padding: '12px' }}>Date</th>
                  <th style={{ padding: '12px' }}>Customer</th>
                  <th style={{ padding: '12px' }}>Payment</th>
                  <th style={{ padding: '12px' }}>Discount</th>
                  <th style={{ padding: '12px' }}>Coupon</th>
                  <th style={{ padding: '12px' }}>Order Amount</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '20px', textAlign: 'center', color: '#6b7280' }}>
                      No orders in this period.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order._id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '12px', fontWeight: 600 }}>{order.orderNumber}</td>
                      <td style={{ padding: '12px' }}>
                        {new Date(order.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td style={{ padding: '12px' }}>{order.user?.name || 'Guest'}</td>
                      <td style={{ padding: '12px' }}>
                        {order.paymentMethod} ({order.paymentStatus})
                      </td>
                      <td style={{ padding: '12px', color: '#16a34a' }}>
                        {formatINR(order.totalDiscount)}
                      </td>
                      <td style={{ padding: '12px', color: '#ff5722' }}>
                        {formatINR(order.couponDiscount)}
                      </td>
                      <td style={{ padding: '12px', fontWeight: 700 }}>
                        {formatINR(order.finalTotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}