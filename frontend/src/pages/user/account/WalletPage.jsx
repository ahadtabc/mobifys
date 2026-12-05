import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Wallet, ArrowRight, ShieldCheck, Gift, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setUser } from '@/redux/slices/authSlice';
import './accountShared.css';

export default function MyWallet() {
  const authUser = useSelector((state) => state.auth.user);
  const [profile, setProfile] = useState(authUser || null);
  const [loading, setLoading] = useState(!authUser);
  const dispatch = useDispatch();

  useEffect(() => {
    let active = true;

    axiosInstance
      .get('/user/profile')
      .then(({ data }) => {
        if (!active || !data?.user) return;
        setProfile(data.user);
        dispatch(setUser(data.user));
      })
      .catch((err) => {
        if (active && !err?.isBlockedLogout) {
          toast.error(err.response?.data?.message || 'Failed to load wallet details');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dispatch]);

  if (loading) {
    return (
      <div className="account-page">
        <div className="account-card">
          <p className="account-card-sub">Loading your wallet...</p>
        </div>
      </div>
    );
  }

  const walletBalance = Number(profile?.walletBalance || 0);

  return (
    <div className="account-page">
      <div className="account-page-header">
        <div>
          <h1>My Wallet</h1>
          <p>View your available Mobifys wallet balance and instant checkout benefits.</p>
        </div>

        <Link to="/products" className="btn-account-primary">
          <ShoppingBag size={14} /> Shop Robotics
        </Link>
      </div>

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

        <div className="account-inline-action-row">
          <Link to="/cart" className="btn-account-outline">
            Go to Cart <ArrowRight size={14} />
          </Link>
          <Link to="/profile/referral" className="btn-account-outline">
            Refer &amp; Earn <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
}
