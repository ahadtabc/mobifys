// Admin ReferralsPage: view referred signups and referral bonus overview

import { useEffect, useState } from 'react';
import { Gift, Users, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';

export default function ReferralsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    axiosInstance
      .get('/admin/users/referrals')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) toast.error(err.response?.data?.message || 'Failed to load referrals');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <TimelessLoader section label="Loading referral analytics..." />;
  }

  const summary = data?.summary || {};
  const referrals = data?.referrals || [];

  return (
    <div style={{ padding: '0 0 20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: '#fff7ed',
            border: '1px solid #fed7aa',
            color: '#ff5722',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Gift size={20} />
        </span>
        <div>
          <h1 style={{ margin: 0, fontSize: '20px' }}>Referrals Overview</h1>
          <p style={{ margin: 0, fontSize: '13px', color: '#6b7280' }}>
            Track customer referrals and Mobifys wallet rewards (₹200 referrer + ₹100 welcome bonus).
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
        }}
      >
        {[
          {
            label: 'Total Referred Users',
            value: summary.totalReferredUsers || 0,
            icon: Users,
            bg: '#eff6ff',
            border: '#bfdbfe',
            color: '#2563eb',
          },
          {
            label: 'Verified Referrals',
            value: summary.verifiedReferrals || 0,
            icon: Gift,
            bg: '#fff7ed',
            border: '#fed7aa',
            color: '#ff5722',
          },
          {
            label: 'Total Rewards Credited',
            value: `₹${Number(summary.totalRewardsCredited || 0).toLocaleString('en-IN')}`,
            icon: Wallet,
            bg: '#ecfdf5',
            border: '#a7f3d0',
            color: '#059669',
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

      {/* Referrals Table */}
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
              <th style={{ padding: '12px' }}>New Customer</th>
              <th style={{ padding: '12px' }}>Email</th>
              <th style={{ padding: '12px' }}>Referred By</th>
              <th style={{ padding: '12px' }}>Referral Code</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px' }}>Joined On</th>
            </tr>
          </thead>
          <tbody>
            {referrals.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: '#6b7280' }}>
                  No referred signups yet.
                </td>
              </tr>
            ) : (
              referrals.map((u) => (
                <tr key={u._id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{u.name}</td>
                  <td style={{ padding: '12px', color: '#6b7280' }}>{u.email}</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{u.referredBy?.name || '—'}</td>
                  <td style={{ padding: '12px' }}>
                    <code style={{ background: '#fff7ed', color: '#ff5722', padding: '2px 7px', borderRadius: '6px' }}>
                      {u.referredBy?.referralCode || '—'}
                    </code>
                  </td>
                  <td style={{ padding: '12px' }}>
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 600,
                        background: u.status === 'active' ? '#dcfce7' : '#fef9c3',
                        color: u.status === 'active' ? '#166534' : '#854d0e',
                      }}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px', color: '#6b7280' }}>
                    {new Date(u.createdAt).toLocaleDateString('en-IN')}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
