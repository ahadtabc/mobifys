
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Gift,
  Copy,
  Check,
  Share2,
  Wallet,
  Users,
  Link as LinkIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import { setUser } from '@/redux/slices/authSlice';
import copyTextToClipboard from '@/utils/copyTextToClipboard';
import '@/styles/pages/user/account/accountShared.css';

export default function ReferAndEarn() {
  // --- Component State & Hooks ---
  const authUser = useSelector((state) => state.auth.user);

  const [profile, setProfile] = useState(authUser || null);
  const [referralStats, setReferralStats] = useState({
    referrerBonus: 200,
    refereeWelcomeGift: 100,
    totalReferredUsers: 0,
    verifiedReferrals: 0,
    totalEarned: 0,
    referredUsers: [],
  });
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

    Promise.all([
      axiosInstance.get('/user/profile'),
      axiosInstance.get('/user/profile/referrals').catch(() => ({ data: null })),
    ])
      .then(([profileRes, refRes]) => {
        if (!active) return;
        if (profileRes?.data?.user) {
          setProfile(profileRes.data.user);
          dispatch(setUser(profileRes.data.user));
        }
        if (refRes?.data) {
          setReferralStats({
            referrerBonus: refRes.data.referrerBonus ?? 200,
            refereeWelcomeGift: refRes.data.refereeWelcomeGift ?? 100,
            totalReferredUsers: refRes.data.totalReferredUsers ?? 0,
            verifiedReferrals: refRes.data.verifiedReferrals ?? 0,
            totalEarned: refRes.data.totalEarned ?? 0,
            referredUsers: refRes.data.referredUsers || [],
          });
        }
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

  // --- Share Referral Link ---
  const handleShareReferralLink = async () => {
    if (!profile?.referralCode) return;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join Mobifys with my referral link',
          text: `Use my referral code ${profile.referralCode} on Mobifys and get a â‚¹${referralStats.refereeWelcomeGift} welcome gift!`,
          url: referralLink,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await copyTextToClipboard(referralLink);

      setCopiedLink(true);
      toast.success('Referral link copied to share');

      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('Could not share the referral link');
    }
  };

  // --- Loading UI ---
  if (loading) {
    return (
      <div className="account-page">
        <div className="account-card">
          <TimelessLoader section label="Loading referral details..." />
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
      </div>

      {/* Referral Details Card */}
      <div className="account-card">
        <div>
          <h2>Your Referral Overview</h2>
          <p className="account-card-sub">
            Invite friends to Mobifys using your referral code or link and track your rewards.
          </p>
        </div>

        {/* Referral Earnings Summary */}
        <div className="account-summary-grid">
          <div className="account-summary-box">
            <div className="account-summary-head">
              <span className="account-summary-label">
                <span className="account-summary-icon">
                  <Wallet size={16} />
                </span>
                Total Referral Earnings
              </span>
              <span className="account-status-pill">ACTIVE</span>
            </div>
            <div className="account-summary-value">
              â‚¹{Number(referralStats.totalEarned || 0).toLocaleString('en-IN')}
            </div>
            <p className="account-summary-note">
              Credited directly to your Mobifys wallet
            </p>
          </div>

          <div className="account-summary-box">
            <div className="account-summary-head">
              <span className="account-summary-label">
                <span className="account-summary-icon">
                  <Users size={16} />
                </span>
                Referred Friends
              </span>
            </div>
            <div className="account-summary-value">
              {referralStats.totalReferredUsers}
            </div>
            <p className="account-summary-note">
              {referralStats.verifiedReferrals} active verified signups
            </p>
          </div>
        </div>

        {/* Invite Code & Referral Link */}
        <div className="account-summary-grid">
          <div className="account-summary-box">
            <div className="account-summary-head">
              <span className="account-summary-label">
                <span className="account-summary-icon">
                  <Gift size={16} />
                </span>
                Personal Invite Code
              </span>
            </div>

            <div className="account-referral-row">
              {profile?.referralCode ? (
                <button
                  type="button"
                  className={`account-referral-code-pill ${copiedCode ? 'is-copied' : ''}`}
                  onClick={handleCopyReferralCode}
                  aria-label="Copy referral code"
                  title="Click to copy referral code"
                >
                  <span className="account-referral-code">{profile.referralCode}</span>
                  <span className="account-referral-copy-chip">
                    {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </span>
                </button>
              ) : (
                <span className="account-referral-code">Unavailable</span>
              )}
            </div>

            <p className="account-summary-note">
              Friends can enter this code when creating their Mobifys account.
            </p>
          </div>

          <div className="account-summary-box">
            <div className="account-summary-head">
              <span className="account-summary-label">
                <span className="account-summary-icon">
                  <LinkIcon size={16} />
                </span>
                Referral Link
              </span>

              {profile?.referralCode && (
                <button
                  type="button"
                  className="btn-account-primary"
                  onClick={handleShareReferralLink}
                  aria-label="Share referral link"
                >
                  {copiedLink ? <Check size={14} /> : <Share2 size={14} />}
                  {copiedLink ? 'Copied' : 'Share Link'}
                </button>
              )}
            </div>

            <p className="account-summary-note">
              {profile?.referralCode
                ? 'Share your invite link directly with friendsâ€”your referral code is auto-filled on signup.'
                : 'Referral link unavailable.'}
            </p>
          </div>
        </div>

        {/* Referral Reward Breakdown */}
        <div className="account-summary-grid">
          <div className="account-summary-box">
            <div className="account-summary-label">
              <span className="account-summary-icon">
                <Wallet size={16} />
              </span>
              You Earn â‚¹{referralStats.referrerBonus}
            </div>

            <p className="account-summary-note">
              Get â‚¹{referralStats.referrerBonus} credited straight to your
              Mobifys wallet for every verified friend who joins using your
              code or link.
            </p>
          </div>

          <div className="account-summary-box">
            <div className="account-summary-label">
              <span className="account-summary-icon">
                <Gift size={16} />
              </span>
              Friend Gets â‚¹{referralStats.refereeWelcomeGift} Welcome Gift
            </div>

            <p className="account-summary-note">
              Your invited friend receives â‚¹{referralStats.refereeWelcomeGift}{' '}
              instant welcome discount on their first order.
            </p>
          </div>
        </div>

        {/* Referred Users List */}
        <div>
          <h3 className="account-referral-section-title">
            Referred Users ({referralStats.referredUsers.length})
          </h3>
          {referralStats.referredUsers.length === 0 ? (
            <div className="account-summary-box">
              <p className="account-summary-note">
                No friends have joined with your referral code yet.
              </p>
            </div>
          ) : (
            <div className="account-referral-list">
              {referralStats.referredUsers.map((friend) => {
                const isCredited = Number(friend.rewardEarned || 0) > 0;
                const isCompleted =
                  isCredited ||
                  String(friend.status || '').toLowerCase() === 'completed' ||
                  String(friend.status || '').toLowerCase() === 'verified';
                const initial = String(friend.name || 'U').trim().charAt(0).toUpperCase();

                return (
                  <div key={friend._id} className="account-referral-item">
                    <div className="account-referral-item-left">
                      <span className="account-referral-avatar" aria-hidden="true">
                        {initial}
                      </span>
                      <div>
                        <div className="account-referral-name">{friend.name}</div>
                        <div className="account-referral-meta">
                          Joined{' '}
                          {new Date(friend.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="account-referral-item-right">
                      <span
                        className={`account-referral-status ${
                          isCompleted ? 'is-completed' : 'is-pending'
                        }`}
                      >
                        {isCompleted ? 'Completed' : 'Pending'}
                      </span>
                      <span
                        className={`account-referral-reward ${
                          isCredited ? 'is-credited' : ''
                        }`}
                      >
                        {isCredited ? `+â‚¹${friend.rewardEarned}` : 'Pending OTP'}
                      </span>
                    </div>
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
