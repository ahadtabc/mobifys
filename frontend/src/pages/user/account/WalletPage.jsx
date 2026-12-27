// React Page: My Wallet (`WalletPage.jsx`)

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Wallet, ShieldCheck, Gift, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import { setUser } from '@/redux/slices/authSlice';
import './accountShared.css';

export default function MyWallet() {
  // --- Component State & Hooks ---
  const authUser = useSelector((state) => state.auth.user);
  const [profile, setProfile] = useState(authUser || null);
  const [loading, setLoading] = useState(!authUser);
  const [transactions, setTransactions] = useState([]);
  const dispatch = useDispatch();

  // --- Load Data on Mount (useEffect) ---
  useEffect(() => {
    let active = true;

    axiosInstance
  .get('/user/wallet')
  .then(({ data }) => {
    if (!active) return;
    setTransactions(data.transactions || []);
    setProfile((prev) => ({ ...(prev || {}), walletBalance: data.balance ?? 0 }));
    if (authUser) {
      dispatch(setUser({ ...authUser, walletBalance: data.balance ?? 0 }));
    }
  })

    return () => {
      active = false;
    };
  }, [dispatch]);

  // --- UI Render (JSX) ---
  if (loading) {
    return (
      <div className="account-page">
        <div className="account-card">
          <TimelessLoader section label="Loading your wallet..." />
        </div>
      </div>
    );
  }

  const walletBalance = Number(profile?.walletBalance || 0);

  return (
    <div className="account-page">
      {/* Page Header & Shop Link */}
      <div className="account-page-header">
        <div>
          <h1>My Wallet</h1>
          <p>View your available Mobifys wallet balance and instant checkout benefits.</p>
        </div>

        <Link to="/products" className="btn-account-primary">
          <ShoppingBag size={14} /> Shop Robotics
        </Link>
      </div>

      {/* Wallet Balance & Benefits Card */}
      <div className="account-card">
        <div>
          <h2>Wallet Balance</h2>
          <p className="account-card-sub">
            Use your wallet credits directly during hardware checkout.
          </p>
        </div>

        <div className="account-summary-box">
          <div className="account-summary-head">
            <span className="account-summary-label">
              <span className="account-summary-icon">
                <Wallet size={16} />
              </span>
              Available Balance
            </span>
            <span className="account-status-pill">ACTIVE</span>
          </div>

          <div className="account-summary-value">
            ₹{walletBalance.toLocaleString('en-IN')}.00
          </div>

          <p className="account-summary-note">
            Instant wallet checkout is active for eligible Mobifys orders.
          </p>
        </div>

        {/* Wallet Benefits Breakdown */}
        <div className="account-summary-grid">
          <div className="account-summary-box">
            <div className="account-summary-label">
              <span className="account-summary-icon">
                <Gift size={16} />
              </span>
              Earn via Referrals
            </div>
            <p className="account-summary-note">
              Invite friends with your referral code to earn Mobifys wallet rewards.
            </p>
          </div>

          <div className="account-summary-box">
            <div className="account-summary-label">
              <span className="account-summary-icon">
                <ShieldCheck size={16} />
              </span>
              Instant Order Refunds
            </div>
            <p className="account-summary-note">
              Eligible cancellations and returns can be credited straight to your wallet.
            </p>
          </div>
        </div>
              {/* Wallet Transaction History */}
        <div style={{ marginTop: '22px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '10px' }}>
            Transaction History
          </h3>
          {transactions.length === 0 ? (
            <p className="account-summary-note">No wallet transactions yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {transactions.map((tx) => {
                const isCredit = tx.type === 'CREDIT';
                return (
                  <div
                    key={tx._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid #e5e7eb',
                      backgroundColor: '#fafafa',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>
                        {tx.description}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#6b7280', marginTop: '2px' }}>
                        {tx.source?.replace('_', ' ')} •{' '}
                        {new Date(tx.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                    <strong
                      style={{
                        fontSize: '14px',
                        color: isCredit ? '#16a34a' : '#dc2626',
                      }}
                    >
                      {isCredit ? '+' : '−'}₹{Number(tx.amount || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
      </div>
    </div>
  );
}
