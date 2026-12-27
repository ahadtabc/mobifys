
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Gift,
  Copy,
  Check,
  Wallet,
  Users,
  Link as LinkIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import { setUser } from '@/redux/slices/authSlice';
import copyTextToClipboard from '@/utils/copyTextToClipboard';
import './accountShared.css';

export default function ReferAndEarn() {
  // --- Component State & Hooks ---
  const authUser = useSelector((state) => state.auth.user);

  const [profile, setProfile] = useState(authUser || null);
  const [loading, setLoading] = useState(!authUser);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const dispatch = useDispatch();

  // --- Referral Link ---
  const referralLink = `${window.location.origin}/signup?ref=${encodeURIComponent(
    profile?.referralCode || ''
  )}`;

  // --- Load Data on Mount ---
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
          toast.error(
            err.response?.data?.message ||
              'Failed to load referral details'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dispatch]);

  // --- Copy Referral Code ---
  const handleCopyReferralCode = async () => {
    if (!profile?.referralCode) return;

    try {
      await copyTextToClipboard(profile.referralCode);

      setCopiedCode(true);
      toast.success('Referral code copied');

      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      toast.error('Could not copy the referral code');
    }
  };

  // --- Copy Referral Link ---
  const handleCopyReferralLink = async () => {
    if (!profile?.referralCode) return;

    try {
      await copyTextToClipboard(referralLink);

      setCopiedLink(true);
      toast.success('Referral link copied');

      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('Could not copy the referral link');
    }
  };

  // --- Loading UI ---
  if (loading) {
    return (
      <div className="account-page">
        <div className="account-card">
          <TimelessLoader
            section
            label="Loading referral details..."
          />
        </div>
      </div>
    );
  }

  // --- Main UI ---
  return (
    <div className="account-page">
      {/* Page Header & Wallet Shortcut */}
      <div className="account-page-header">
        <div>
          <h1>Refer &amp; Earn</h1>
          <p>
            Share your unique referral code with friends and earn
            Mobifys wallet rewards.
          </p>
        </div>

        <Link
          to="/profile/wallet"
          className="btn-account-outline"
        >
          <Wallet size={14} />
          View Wallet
        </Link>
      </div>

      {/* Referral Details Card */}
      <div className="account-card">
        <div>
          <h2>Your Referral Details</h2>
          <p className="account-card-sub">
            Invite your friends to Mobifys using your referral
            code or referral link.
          </p>
        </div>

        {/* Referral Code */}
        <div className="account-summary-box">
          <div className="account-summary-head">
            <span className="account-summary-label">
              <span className="account-summary-icon">
                <Gift size={16} />
              </span>
              Personal Invite Code
            </span>

            {profile?.referralCode && (
              <button
                type="button"
                className="btn-account-primary"
                onClick={handleCopyReferralCode}
                aria-label="Copy referral code"
              >
                {copiedCode ? (
                  <Check size={14} />
                ) : (
                  <Copy size={14} />
                )}
                {copiedCode ? 'Copied' : 'Copy Code'}
              </button>
            )}
          </div>

          <div className="account-referral-row">
            <span className="account-referral-code">
              {profile?.referralCode || 'Unavailable'}
            </span>
          </div>

          <p className="account-summary-note">
            Share this code via message or email so friends can
            enter it while creating their Mobifys account.
          </p>
        </div>

        {/* Referral Link */}
        <div className="account-summary-box">
          <div className="account-summary-head">
            <span className="account-summary-label">
              <span className="account-summary-icon">
                <LinkIcon size={16} />
              </span>
              Referral Link (Token URL)
            </span>

            {profile?.referralCode && (
              <button
                type="button"
                className="btn-account-primary"
                onClick={handleCopyReferralLink}
                aria-label="Copy referral link"
              >
                {copiedLink ? (
                  <Check size={14} />
                ) : (
                  <Copy size={14} />
                )}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            )}
          </div>

          <div className="account-referral-row">
            <span
              className="account-referral-code"
              title={referralLink}
            >
              {profile?.referralCode
                ? referralLink
                : 'Unavailable'}
            </span>
          </div>

          <p className="account-summary-note">
            Send this link directly to your friends. Your referral
            code will be automatically filled in on the signup page.
          </p>
        </div>

        {/* Two-Step How-It-Works Summary */}
        <div className="account-summary-grid">
          <div className="account-summary-box">
            <div className="account-summary-label">
              <span className="account-summary-icon">
                <Users size={16} />
              </span>
              1. Share With Friends
            </div>

            <p className="account-summary-note">
              Share your referral code or unique signup link
              with fellow robotics enthusiasts.
            </p>
          </div>

          <div className="account-summary-box">
            <div className="account-summary-label">
              <span className="account-summary-icon">
                <Wallet size={16} />
              </span>
              2. Earn Wallet Rewards
            </div>

            <p className="account-summary-note">
              Rewards are added directly to your Mobifys wallet
              balance for future orders.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
