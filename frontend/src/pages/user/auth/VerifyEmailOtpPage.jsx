// VerifyEmailOtpPage: 6-digit email OTP verification and resend

import { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { MailCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setUser } from '@/redux/slices/authSlice';
import OtpInput from '@/components/common/OtpInput';
import TimelessLoader from '@/components/common/TimelessLoader';
import { otpRules, toastAuthError, toastFirstFormError } from '@/utils/formValidation';
import OtpVerifiedPanel from './OtpVerifiedPanel';
import '@/styles/pages/user/auth/userAuth.css';

export default function VerifyEmailOtp() {
  // --- State ---
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();

  const email = location.state?.email || searchParams.get('email') || '';
  const purpose = location.state?.purpose || searchParams.get('purpose') || 'signup';
  const isUnblockVerify = purpose === 'unblock_verify';
  const [timer, setTimer] = useState(120);
  const [verifiedMessage, setVerifiedMessage] = useState('');
  const [verifiedUser, setVerifiedUser] = useState(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { otp: '' },
    mode: 'onSubmit',
  });

  const watchedOtp = useWatch({ control, name: 'otp', defaultValue: '' });

  // --- Effects ---
  useEffect(() => {
    if (!verifiedUser) return undefined;

    return () => {
      dispatch(setUser(verifiedUser));
    };
  }, [verifiedUser, dispatch]);

  useEffect(() => {
    if (!email) {
      navigate(isUnblockVerify ? '/login' : '/signup', { replace: true });
      return;
    }
    if (timer <= 0 || verifiedMessage) return;

    const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
    return () => clearInterval(interval);
  }, [email, isUnblockVerify, timer, verifiedMessage, navigate]);

  // --- Handlers ---
  const handleContinueHome = useCallback(() => {
    if (verifiedUser) {
      dispatch(setUser(verifiedUser));
    }
    navigate('/', { replace: true });
  }, [verifiedUser, dispatch, navigate]);

  const onVerify = async ({ otp }) => {
    try {
      const { data } = await axiosInstance.post('/user/auth/verify-signup-otp', {
        email,
        otp,
        purpose,
      });
      setVerifiedUser(data.user);
      const successMessage = data.message || 'Account verified successfully!';
      toast.success(successMessage);
      setVerifiedMessage(successMessage);
    } catch (err) {
      toastAuthError(err, 'OTP verification failed');
    }
  };

  const handleResend = async () => {
    try {
      const { data } = await axiosInstance.post('/user/auth/resend-otp', {
        email,
        purpose,
      });
      toast.success(data.message);
      setTimer(120);
    } catch (err) {
      toastAuthError(err, 'Failed to resend OTP');
    }
  };

  // --- Render ---
  return (
    <div className="user-auth-wrapper">
      <div className="user-auth-card">
        {verifiedMessage ? (
          <OtpVerifiedPanel
            title="Email Verified!"
            message={verifiedMessage}
            countdownLabel="Redirecting to home page"
            actionLabel="Continue to Home"
            onContinue={handleContinueHome}
          />
        ) : (
          <form
            onSubmit={handleSubmit(onVerify, toastFirstFormError)}
            className="user-auth-form"
            noValidate
          >
            {/* Header */}
            <div className="user-auth-header">
              <div className="auth-badge-square">
                <MailCheck size={24} />
              </div>
              <h1>{isUnblockVerify ? 'Unlock Your Account' : 'Verify Your Email'}</h1>
              <p>
                {isUnblockVerify ? (
                  <>
                    Your account was unblocked by an administrator. We have sent a 6-digit
                    verification code to <strong>{email}</strong>. Enter the code below to unlock
                    your account.
                  </>
                ) : (
                  <>
                    We have sent a 6-digit verification code to <strong>{email}</strong>. Enter the
                    code below to proceed.
                  </>
                )}
              </p>
            </div>

            {/* OTP Input */}
            <div>
              <Controller
                name="otp"
                control={control}
                rules={otpRules()}
                render={({ field }) => (
                  <OtpInput
                    value={field.value}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                  />
                )}
              />
              {errors.otp && (
                <p className="field-error-text" style={{ textAlign: 'center' }}>
                  {errors.otp.message}
                </p>
              )}
            </div>

            {/* Resend Timer */}
            <div className="otp-resend-line">
              Didn&apos;t receive the code?{' '}
              {timer > 0 ? (
                <span style={{ color: '#ff5722', fontWeight: 600 }}>
                  Resend in {String(Math.floor(timer / 60)).padStart(2, '0')}:
                  {String(timer % 60).padStart(2, '0')}
                </span>
              ) : (
                <button type="button" onClick={handleResend}>
                  Resend OTP
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || watchedOtp.length !== 6}
              className="btn-user-submit"
            >
              {isSubmitting ? (
                <TimelessLoader inline size="xs" tone="light" label="Verifying..." />
              ) : (
                <>
                  Verify &amp; Continue
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            {/* Footer */}
            <div className="auth-switch-footer">
              <Link
                to={isUnblockVerify ? '/login' : '/signup'}
                className="orange-link"
                style={{ color: '#6b7280' }}
              >
                <ArrowLeft size={13} style={{ verticalAlign: 'middle' }} />{' '}
                {isUnblockVerify ? 'Back to sign in' : 'Back to registration'}
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
