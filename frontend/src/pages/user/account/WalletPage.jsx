// React Page: My Wallet (`WalletPage.jsx`)

import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Wallet, ShieldCheck, Gift, PlusCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import { setUser } from '@/redux/slices/authSlice';
import '@/styles/pages/user/account/accountShared.css';

const QUICK_RECHARGE_AMOUNTS = [500, 1000, 2000, 5000];
const MIN_RECHARGE_AMOUNT = 10;
const MAX_RECHARGE_AMOUNT = 100000;

export default function MyWallet() {
  // --- Component State & Hooks ---
  const authUser = useSelector((state) => state.auth.user);
  const authUserRef = useRef(authUser);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);
  const [profile, setProfile] = useState(authUser || null);
  const [loading, setLoading] = useState(!authUser);
  const [transactions, setTransactions] = useState([]);
  const [rechargeAmount, setRechargeAmount] = useState('1000');
  const [recharging, setRecharging] = useState(false);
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
        if (authUserRef.current) {
          dispatch(setUser({ ...authUserRef.current, walletBalance: data.balance ?? 0 }));
        }
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err.response?.data?.message || 'Failed to load wallet');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dispatch]);

  // --- Handlers ---
  const handleRechargeWallet = async (event) => {
    event.preventDefault();
    if (recharging) return;

    const amount = Math.round(Number(rechargeAmount));
    if (
      !Number.isFinite(amount) ||
      amount < MIN_RECHARGE_AMOUNT ||
      amount > MAX_RECHARGE_AMOUNT
    ) {
      toast.error(
        `Enter an amount between â‚¹${MIN_RECHARGE_AMOUNT} and â‚¹${MAX_RECHARGE_AMOUNT.toLocaleString('en-IN')}`
      );
      return;
    }

    if (!window.Razorpay) {
      toast.error('Razorpay SDK failed to load. Refresh and try again.');
      return;
    }

    try {
      setRecharging(true);
      const { data } = await axiosInstance.post('/user/wallet/recharge/order', {
        amount,
      });

      const { razorpayOrder } = data || {};
      if (!razorpayOrder?.id) {
        throw new Error(data?.message || 'Razorpay order was not returned by server');
      }
      let handled = false;

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || 'INR',
        name: 'Mobifys',
        description: 'Mobifys Wallet Recharge',
        order_id: razorpayOrder.id,
        prefill: {
          name: authUser?.name || '',
          email: authUser?.email || '',
          contact: authUser?.phone || '',
        },
        retry: {
          enabled: false,
        },
        theme: { color: '#ff5722' },
        handler: async (response) => {
          handled = true;
          try {
            const verifyRes = await axiosInstance.post('/user/wallet/recharge/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            const updatedBalance = verifyRes.data?.balance ?? 0;
            setTransactions(verifyRes.data?.transactions || []);
            setProfile((prev) => ({ ...(prev || {}), walletBalance: updatedBalance }));
            if (authUser) {
              dispatch(setUser({ ...authUser, walletBalance: updatedBalance }));
            }
            toast.success(verifyRes.data?.message || 'Wallet recharged successfully');
          } catch (err) {
            toast.error(err.response?.data?.message || 'Wallet recharge verification failed');
          } finally {
            setRecharging(false);
          }
        },
        modal: {
          ondismiss: () => {
            if (handled) return;
            setRecharging(false);
            toast.error('Wallet recharge cancelled');
          },
        },
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', (resp) => {
        handled = true;
        setRecharging(false);
        toast.error(resp?.error?.description || 'Razorpay payment failed');
      });
      rzpInstance.open();
    } catch (err) {
      setRecharging(false);
      toast.error(
        err.response?.data?.message || err.message || 'Could not initiate wallet recharge'
      );
    }
  };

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
      {/* Page Header */}
      <div className="account-page-header">
        <div>
          <h1>My Wallet</h1>
          <p>View your available Mobifys wallet balance, recharge via Razorpay, and track activity.</p>
        </div>
      </div>

      {/* Wallet Balance & Recharge Card */}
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
            â‚¹{walletBalance.toLocaleString('en-IN')}.00
          </div>

          <p className="account-summary-note">
            Instant wallet checkout is active for eligible Mobifys orders.
          </p>
        </div>

        {/* Recharge Wallet via Razorpay */}
        <form
          onSubmit={handleRechargeWallet}
          className="account-summary-box"
          style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
        >
          <div className="account-summary-head">
            <span className="account-summary-label">
              <span className="account-summary-icon">
                <PlusCircle size={16} />
              </span>
              Recharge Wallet
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {QUICK_RECHARGE_AMOUNTS.map((amt) => {
              const isSelected = Number(rechargeAmount) === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  disabled={recharging}
                  onClick={() => setRechargeAmount(String(amt))}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    fontSize: '12px',
                    fontWeight: 600,
                    border: isSelected ? '1px solid #ff5722' : '1px solid #e5e7eb',
                    backgroundColor: isSelected ? '#fff3ed' : '#ffffff',
                    color: isSelected ? '#ff5722' : '#374151',
                  }}
                >
                  +â‚¹{amt.toLocaleString('en-IN')}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 180px', maxWidth: '240px' }}>
              <span
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#6b7280',
                }}
              >
                â‚¹
              </span>
              <input
                type="number"
                min={MIN_RECHARGE_AMOUNT}
                max={MAX_RECHARGE_AMOUNT}
                step="1"
                value={rechargeAmount}
                onChange={(e) => setRechargeAmount(e.target.value)}
                disabled={recharging}
                placeholder="Enter amount"
                aria-label="Recharge amount in INR"
                style={{
                  width: '100%',
                  height: '40px',
                  padding: '0 12px 0 28px',
                  borderRadius: '10px',
                  border: '1px solid #e5e7eb',
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#111827',
                  backgroundColor: '#ffffff',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={recharging}
              className="btn-account-primary"
              style={{ height: '40px' }}
            >
              {recharging ? (
                <TimelessLoader inline size="xs" tone="light" label="Processing..." />
              ) : (
                <>
                  <PlusCircle size={15} /> Add Money
                </>
              )}
            </button>
          </div>
        </form>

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
                        {tx.description
                          ?.replace(/\s*\(â‚¹[^)]+\)\s*$/, '')
                          .replace(/^Wallet recharge via Razorpay$/i, 'Wallet recharged')}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#6b7280', marginTop: '2px' }}>
                        {new Date(tx.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </div>
                    </div>
                    <strong
                      style={{
                        fontSize: '14px',
                        color: isCredit ? '#16a34a' : '#dc2626',
                      }}
                    >
                      {isCredit ? '+' : 'âˆ’'}â‚¹{Number(tx.amount || 0).toLocaleString('en-IN')}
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
