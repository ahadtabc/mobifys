// Delete Account Section: red Delete button -> Caution ("delete"/"DELETE") modal -> Identity + OTP modal -> Success dialog

import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  LifeBuoy,
  Lock,
  Mail,
  MailCheck,
  ShieldAlert,
  Trash2,
  User,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { logoutUserState } from '@/redux/slices/authSlice';
import OtpInput from '@/components/common/OtpInput';

export default function DeleteAccountSection() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const isGoogleUser = Boolean(user?.isGoogleUser);

  // 'closed' | 'caution' | 'verify' | 'otp' | 'success'
  const [modalStep, setModalStep] = useState('closed');
  const [confirmWord, setConfirmWord] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Hold-to-delete button state
  const HOLD_DURATION_MS = 1500;
  const [isHoldingDelete, setIsHoldingDelete] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdRafRef = useRef(null);
  const holdStartRef = useRef(0);

  const cancelHoldDelete = useCallback(() => {
    if (holdRafRef.current) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setIsHoldingDelete(false);
    setHoldProgress(0);
  }, []);

  const startHoldDelete = useCallback(() => {
    if (holdRafRef.current || modalStep !== 'closed') return;
    setIsHoldingDelete(true);
    holdStartRef.current = performance.now();

    const step = (now) => {
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setHoldProgress(pct);

      if (pct >= 100) {
        holdRafRef.current = null;
        setIsHoldingDelete(false);
        setHoldProgress(0);
        setConfirmWord('');
        setModalStep('caution');
        return;
      }
      holdRafRef.current = requestAnimationFrame(step);
    };

    holdRafRef.current = requestAnimationFrame(step);
  }, [modalStep]);

  useEffect(() => {
    return () => {
      if (holdRafRef.current) {
        cancelAnimationFrame(holdRafRef.current);
      }
    };
  }, []);

  const resetAndClose = () => {
    if (submitting) return;
    setModalStep('closed');
    setConfirmWord('');
    setFullName('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setOtp('');
  };

  const isCautionConfirmed = confirmWord.trim().toLowerCase() === 'delete';

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      toast.error('Please enter your full name and registered email');
      return;
    }
    if (!isGoogleUser && !password) {
      toast.error('Please enter your password');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axiosInstance.post('/user/profile/delete-account/request-otp', {
        fullName: fullName.trim(),
        email: email.trim(),
        password: isGoogleUser ? undefined : password,
      });
      toast.success(data.message || 'Verification OTP sent to your email');
      setModalStep('otp');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to verify account details');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    if (otp.trim().length !== 6) {
      toast.error('Please enter the 6-digit OTP sent to your email');
      return;
    }

    setSubmitting(true);
    try {
      await axiosInstance.post('/user/profile/delete-account/confirm', {
        otp: otp.trim(),
      });
      setModalStep('success');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid or expired OTP');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = () => {
    dispatch(logoutUserState());
    navigate('/', { replace: true });
  };

  return (
    <>
      <div className="account-card" style={{ borderColor: '#fecaca' }}>
        <div className="account-email-card-head">
          <div>
            <h2 style={{ color: '#991b1b' }}>Delete Account</h2>
            <p className="account-card-sub">
              Deactivate your account and hide your orders, reviews, wallet, and referrals. You can
              recover your account within 30 days through support.
            </p>
          </div>
          <button
            type="button"
            className={`hold-delete-btn ${isHoldingDelete ? 'is-holding' : ''}`}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              startHoldDelete();
            }}
            onPointerUp={cancelHoldDelete}
            onPointerLeave={cancelHoldDelete}
            onPointerCancel={cancelHoldDelete}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                startHoldDelete();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                cancelHoldDelete();
              }
            }}
            onBlur={cancelHoldDelete}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Hold for 1.5 seconds to delete account"
            title="Press and hold to delete account"
          >
            <span
              className="hold-delete-fill"
              style={{ width: `${holdProgress}%` }}
              aria-hidden="true"
            />
            <span className="hold-delete-content">
              <Trash2 size={15} className="hold-delete-icon" />
              <span>{isHoldingDelete ? 'Holding...' : 'Hold to Delete'}</span>
            </span>
          </button>
        </div>
      </div>

      {modalStep !== 'closed' && (
        <div
          className="delete-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && modalStep !== 'success') {
              resetAndClose();
            }
          }}
        >
          {modalStep === 'caution' && (
            <div role="dialog" aria-modal="true" className="delete-modal-card">
              <div className="delete-modal-head">
                <div className="delete-modal-title-group">
                  <div className="delete-modal-icon-badge">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h3 className="delete-modal-title">Caution: Delete Account</h3>
                    <p className="delete-modal-subtitle">
                      Please review the impact and 30-day recovery policy before continuing.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetAndClose}
                  aria-label="Close"
                  className="delete-modal-close-btn"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="delete-modal-warning-box">
                <p className="delete-modal-box-heading">
                  <AlertTriangle size={14} />
                  What happens when you delete your account
                </p>
                <ul className="delete-modal-list">
                  <li>You will be signed out immediately across all active sessions.</li>
                  <li>
                    Your orders, wallet access, and referrals will be deactivated
                    and hidden from active view.
                  </li>
                  <li>
                    After <strong>30 days</strong>, all account data and uploaded images will be{' '}
                    <strong>permanently erased</strong> and cannot be restored.
                  </li>
                </ul>
              </div>

              <div className="delete-modal-recovery-box">
                <p className="delete-modal-box-heading">
                  <LifeBuoy size={14} />
                  30-Day Account Recovery Steps
                </p>
                <ol className="delete-modal-list">
                  <li>Your account is held in our recovery bin for 30 days after deletion.</li>
                  <li>
                    To restore it, contact <strong>Mobifys Support</strong> within 30 days using
                    your registered email address.
                  </li>
                  <li>Once verified by support, your account and history will be reactivated.</li>
                </ol>
              </div>

              <div className="account-field">
                <label htmlFor="delete-caution-input">
                  Type <strong>delete</strong> or <strong>DELETE</strong> to continue
                </label>
                <div className="account-field-input">
                  <ShieldAlert size={16} className="account-field-icon" />
                  <input
                    id="delete-caution-input"
                    type="text"
                    className="no-right-pad"
                    value={confirmWord}
                    onChange={(e) => setConfirmWord(e.target.value)}
                    placeholder="Type DELETE"
                    autoFocus
                  />
                </div>
              </div>

              <div className="delete-modal-footer">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="delete-modal-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!isCautionConfirmed}
                  onClick={() => setModalStep('verify')}
                  className="delete-modal-btn-danger"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {modalStep === 'verify' && (
            <form
              onSubmit={handleRequestOtp}
              noValidate
              role="dialog"
              aria-modal="true"
              className="delete-modal-card is-wide"
            >
              <div className="delete-modal-head">
                <div className="delete-modal-title-group">
                  <div className="delete-modal-icon-badge">
                    <ShieldAlert size={20} />
                  </div>
                  <div>
                    <h3 className="delete-modal-title">Verify Your Identity</h3>
                    <p className="delete-modal-subtitle">
                      Confirm your registered account details to receive a 6-digit deletion OTP.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetAndClose}
                  disabled={submitting}
                  aria-label="Close"
                  className="delete-modal-close-btn"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="delete-modal-warning-box">
                <p className="delete-modal-box-heading">
                  <AlertTriangle size={14} />
                  Important Warning &amp; 30-Day Recovery
                </p>
                <ul className="delete-modal-list">
                  <li>
                    Proceeding will deactivate your account, orders, reviews, wallet, and referrals
                    immediately after OTP confirmation.
                  </li>
                  <li>
                    <strong>Recovery:</strong> You have <strong>30 days</strong> to contact Mobifys
                    Support to restore your account before permanent deletion.
                  </li>
                </ul>
              </div>

              <div className="delete-modal-fields">
                <div className="account-field">
                  <label htmlFor="delete-full-name">Full Name</label>
                  <div className="account-field-input">
                    <User size={16} className="account-field-icon" />
                    <input
                      id="delete-full-name"
                      type="text"
                      className="no-right-pad"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      required
                    />
                  </div>
                </div>

                <div className="account-field">
                  <label htmlFor="delete-email">Registered Email ID</label>
                  <div className="account-field-input">
                    <Mail size={16} className="account-field-icon" />
                    <input
                      id="delete-email"
                      type="email"
                      className="no-right-pad"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your registered email"
                      required
                    />
                  </div>
                </div>

                {!isGoogleUser ? (
                  <div className="account-field">
                    <label htmlFor="delete-password">Account Password</label>
                    <div className="account-field-input">
                      <Lock size={16} className="account-field-icon" />
                      <input
                        id="delete-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your current password"
                        required
                      />
                      <button
                        type="button"
                        className="account-eye-btn"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="delete-modal-google-note">
                    <ShieldAlert size={17} color="#ff5722" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      Signed in with Google — no password needed. A 6-digit verification OTP will
                      be sent to your registered Gmail address.
                    </span>
                  </div>
                )}
              </div>

              <div className="delete-modal-footer">
                <button
                  type="button"
                  onClick={() => setModalStep('caution')}
                  disabled={submitting}
                  className="delete-modal-btn-secondary"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="delete-modal-btn-danger"
                >
                  <MailCheck size={15} />
                  {submitting ? 'Sending OTP...' : 'Send Verification OTP'}
                </button>
              </div>
            </form>
          )}

          {modalStep === 'otp' && (
            <form
              onSubmit={handleConfirmDelete}
              role="dialog"
              aria-modal="true"
              className="delete-modal-card is-otp"
            >
              <div className="delete-modal-head">
                <div className="delete-modal-title-group">
                  <div className="delete-modal-icon-badge">
                    <MailCheck size={20} />
                  </div>
                  <div>
                    <h3 className="delete-modal-title">Enter Verification OTP</h3>
                    <p className="delete-modal-subtitle">
                      Enter the 6-digit code sent to <strong>{email}</strong> to confirm deletion.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetAndClose}
                  disabled={submitting}
                  aria-label="Close"
                  className="delete-modal-close-btn"
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ margin: '10px 0 6px' }}>
                <OtpInput value={otp} onChange={setOtp} length={6} disabled={submitting} />
              </div>

              <div className="delete-modal-footer">
                <button
                  type="button"
                  onClick={() => {
                    setOtp('');
                    setModalStep('verify');
                  }}
                  disabled={submitting}
                  className="delete-modal-btn-secondary"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting || otp.trim().length !== 6}
                  className="delete-modal-btn-danger"
                >
                  <Trash2 size={15} />
                  {submitting ? 'Deleting...' : 'Confirm & Delete Account'}
                </button>
              </div>
            </form>
          )}

          {modalStep === 'success' && (
            <div role="dialog" aria-modal="true" className="delete-modal-card is-success">
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '999px',
                  background: '#ecfdf5',
                  color: '#059669',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '14px',
                }}
              >
                <CheckCircle2 size={28} />
              </div>
              <h3 style={{ margin: '0 0 8px', fontSize: '19px', color: '#111827' }}>
                Account Deleted Successfully
              </h3>
              <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: '#4b5563', lineHeight: 1.6 }}>
                Your account has been deactivated and moved to our <strong>30-day recovery bin</strong>.
              </p>

              <div className="delete-modal-recovery-box">
                <p className="delete-modal-box-heading">
                  <LifeBuoy size={14} />
                  How to Recover Within 30 Days
                </p>
                <ol className="delete-modal-list">
                  <li>Reach out to Mobifys Support within 30 days of deletion.</li>
                  <li>Provide your registered email address for verification.</li>
                  <li>After 30 days, all data and images will be permanently removed.</li>
                </ol>
              </div>

              <button
                type="button"
                onClick={handleFinish}
                style={{
                  width: '100%',
                  height: '42px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'var(--primary)',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
