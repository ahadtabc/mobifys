import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Mail, Lock, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setUser } from '@/redux/slices/authSlice';
import OtpInput from '@/components/common/OtpInput';
import OrbitLoader from '@/components/common/OrbitLoader';
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  confirmPasswordRules,
  emailRules,
  getPasswordChecks,
  strongPasswordRules,
  toastFirstFormError,
} from '@/utils/formValidation';
import './accountShared.css';

export default function AccountSecurity() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const [currentEmail, setCurrentEmail] = useState(user?.email || '');

  // Two-Step Email Change with OTP (1: Current Email OTP, 2: New Email OTP)
  const [currentEmailOtpSent, setCurrentEmailOtpSent] = useState(false);
  const [currentEmailOtp, setCurrentEmailOtp] = useState('');
  const [currentEmailVerified, setCurrentEmailVerified] = useState(false);
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);

  // Password toggles
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const currentEmailForm = useForm({
    defaultValues: { currentEmail: '' },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const newEmailForm = useForm({
    defaultValues: { newEmail: '' },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const passwordForm = useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  useEffect(() => {
    let active = true;

    axiosInstance
      .get('/user/profile')
      .then(({ data }) => {
        if (!active || !data?.user) return;
        dispatch(setUser(data.user));
        setCurrentEmail(data.user.email || '');
      })
      .catch((err) => {
        if (active && !err?.isBlockedLogout) {
          toast.error('Failed to load security details');
        }
      });

    return () => {
      active = false;
    };
  }, [dispatch]);

  const watchedNewPassword = useWatch({
    control: passwordForm.control,
    name: 'newPassword',
    defaultValue: '',
  });
  const { hasMinMaxLen, hasUpperLower, hasNumber, hasSymbol } =
    getPasswordChecks(watchedNewPassword);

  // Step 1a: Send OTP to Current Registered Email
  const onSendCurrentEmailOtp = async ({ currentEmail: enteredCurrentEmail }) => {
    try {
      setEmailLoading(true);
      const { data } = await axiosInstance.post('/user/profile/request-current-email-otp', {
        currentEmail: enteredCurrentEmail.trim().toLowerCase(),
      });
      toast.success(data.message);
      setCurrentEmailOtp('');
      setCurrentEmailOtpSent(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send verification OTP');
    } finally {
      setEmailLoading(false);
    }
  };

  // Step 1b: Verify Current Email OTP -> Unlock New Email Step
  const handleVerifyCurrentEmail = async () => {
    if (currentEmailOtp.trim().length !== 6) {
      return toast.error('Enter the 6-digit OTP sent to your current email');
    }
    const enteredCurrentEmail = currentEmailForm.getValues('currentEmail').trim().toLowerCase();
    try {
      setEmailLoading(true);
      const { data } = await axiosInstance.post('/user/profile/verify-current-email', {
        currentEmail: enteredCurrentEmail,
        otp: currentEmailOtp,
      });
      toast.success(data.message);
      setCurrentEmailVerified(true);
      setCurrentEmailOtp('');
      setCurrentEmailOtpSent(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Current email verification failed');
    } finally {
      setEmailLoading(false);
    }
  };

  // Step 2a: Request OTP for New Email
  const onSendEmailOtp = async ({ newEmail }) => {
    try {
      setEmailLoading(true);
      const { data } = await axiosInstance.post('/user/profile/request-email-change', {
        newEmail: newEmail.trim().toLowerCase(),
      });
      toast.success(data.message);
      setEmailOtp('');
      setEmailOtpSent(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send verification OTP');
    } finally {
      setEmailLoading(false);
    }
  };

  // Step 2b: Verify New Email OTP & Update Email
  const handleVerifyEmailChange = async () => {
    if (emailOtp.trim().length !== 6) {
      return toast.error('Enter the 6-digit OTP sent to your new email');
    }
    const enteredNewEmail = newEmailForm.getValues('newEmail').trim().toLowerCase();
    try {
      setEmailLoading(true);
      const { data } = await axiosInstance.post('/user/profile/verify-email-change', {
        newEmail: enteredNewEmail,
        otp: emailOtp,
      });
      toast.success(data.message);
      if (data.user) {
        dispatch(setUser(data.user));
      }
      setCurrentEmail(data.email);
      currentEmailForm.reset({ currentEmail: '' });
      newEmailForm.reset({ newEmail: '' });
      setCurrentEmailOtp('');
      setCurrentEmailOtpSent(false);
      setCurrentEmailVerified(false);
      setEmailOtp('');
      setEmailOtpSent(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'OTP verification failed');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleRestartEmailChange = () => {
    currentEmailForm.reset({ currentEmail: '' });
    newEmailForm.reset({ newEmail: '' });
    setCurrentEmailOtp('');
    setCurrentEmailOtpSent(false);
    setCurrentEmailVerified(false);
    setEmailOtp('');
    setEmailOtpSent(false);
  };

  // Change Password
  const onChangePassword = async (values) => {
    try {
      const { data } = await axiosInstance.put('/user/profile/change-password', values);
      toast.success(data.message);
      passwordForm.reset();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    }
  };

  return (
    <div className="account-page">
      <div className="account-page-header">
        <div>
          <h1>Account Security</h1>
          <p>Manage your verified email address and update your account password.</p>
        </div>
      </div>

      {/* Section 1: Two-Step Email Verification */}
      <div className="account-card">
        <div>
          <h2>Email Address Verification</h2>
          <p className="account-card-sub">
            Current verified email: <strong>{currentEmail}</strong>
          </p>
        </div>

        <div className="account-email-box">
          {!currentEmailVerified ? (
            <form
              onSubmit={currentEmailForm.handleSubmit(onSendCurrentEmailOtp, toastFirstFormError)}
              noValidate
            >
              <div className="account-email-step-header">
                <span className="account-email-step-badge">Step 1 of 2</span>
                <label htmlFor="user-current-email-verify" className="account-email-step-title">
                  <Mail size={13} />
                  Verify Your Current Registered Email
                </label>
              </div>
              <div className="account-inline-action-row" style={{ marginTop: '10px' }}>
                <Controller
                  name="currentEmail"
                  control={currentEmailForm.control}
                  rules={emailRules('Enter your current registered email address')}
                  render={({ field }) => (
                    <input
                      id="user-current-email-verify"
                      type="email"
                      maxLength={EMAIL_MAX_LENGTH}
                      value={field.value}
                      onChange={(e) => {
                        field.onChange(e.target.value);
                        if (currentEmailOtpSent) {
                          setCurrentEmailOtpSent(false);
                          setCurrentEmailOtp('');
                        }
                      }}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="Enter your current registered email"
                      className={`account-email-input ${
                        currentEmailForm.formState.errors.currentEmail ? 'has-error' : ''
                      }`}
                      disabled={emailLoading}
                      aria-invalid={Boolean(currentEmailForm.formState.errors.currentEmail)}
                    />
                  )}
                />
                <button
                  type="submit"
                  disabled={emailLoading}
                  className="btn-account-outline"
                >
                  {emailLoading && !currentEmailOtpSent ? (
                    <OrbitLoader inline size="xs" label="Sending..." />
                  ) : (
                    'Send Verification OTP'
                  )}
                </button>
              </div>
              {currentEmailForm.formState.errors.currentEmail && (
                <p className="account-field-error">
                  {currentEmailForm.formState.errors.currentEmail.message}
                </p>
              )}

              {currentEmailOtpSent && (
                <div className="account-email-otp-row" style={{ marginTop: '12px' }}>
                  <OtpInput
                    value={currentEmailOtp}
                    onChange={setCurrentEmailOtp}
                    disabled={emailLoading}
                    label="Current email 6-digit OTP"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyCurrentEmail}
                    disabled={emailLoading || currentEmailOtp.length !== 6}
                    className="btn-account-primary"
                  >
                    {emailLoading ? (
                      <OrbitLoader inline size="xs" tone="light" label="Verifying..." />
                    ) : (
                      'Verify Current Email'
                    )}
                  </button>
                </div>
              )}
            </form>
          ) : (
            <form
              onSubmit={newEmailForm.handleSubmit(onSendEmailOtp, toastFirstFormError)}
              noValidate
            >
              <div className="account-email-verified-banner">
                <span className="account-email-verified-status">
                  <CheckCircle2 size={15} />
                  Current email verified ({currentEmail})
                </span>
                <button
                  type="button"
                  onClick={handleRestartEmailChange}
                  disabled={emailLoading}
                  className="account-email-restart-btn"
                >
                  Reset
                </button>
              </div>

              <div className="account-email-step-header" style={{ marginTop: '12px' }}>
                <span className="account-email-step-badge">Step 2 of 2</span>
                <label htmlFor="user-new-email-verify" className="account-email-step-title">
                  <Mail size={13} />
                  Enter &amp; Verify Your New Email Address
                </label>
              </div>

              <div className="account-inline-action-row" style={{ marginTop: '10px' }}>
                <Controller
                  name="newEmail"
                  control={newEmailForm.control}
                  rules={emailRules('Enter the new email address')}
                  render={({ field }) => (
                    <input
                      id="user-new-email-verify"
                      type="email"
                      maxLength={EMAIL_MAX_LENGTH}
                      value={field.value}
                      onChange={(e) => {
                        field.onChange(e.target.value);
                        if (emailOtpSent) {
                          setEmailOtpSent(false);
                          setEmailOtp('');
                        }
                      }}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      placeholder="Enter new email address"
                      className={`account-email-input ${
                        newEmailForm.formState.errors.newEmail ? 'has-error' : ''
                      }`}
                      disabled={emailLoading}
                      aria-invalid={Boolean(newEmailForm.formState.errors.newEmail)}
                    />
                  )}
                />
                <button
                  type="submit"
                  disabled={emailLoading}
                  className="btn-account-outline"
                >
                  {emailLoading && !emailOtpSent ? (
                    <OrbitLoader inline size="xs" label="Sending..." />
                  ) : (
                    'Send Verification OTP'
                  )}
                </button>
              </div>
              {newEmailForm.formState.errors.newEmail && (
                <p className="account-field-error">
                  {newEmailForm.formState.errors.newEmail.message}
                </p>
              )}

              {emailOtpSent && (
                <div className="account-email-otp-row" style={{ marginTop: '12px' }}>
                  <OtpInput
                    value={emailOtp}
                    onChange={setEmailOtp}
                    disabled={emailLoading}
                    label="New email 6-digit OTP"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyEmailChange}
                    disabled={emailLoading || emailOtp.length !== 6}
                    className="btn-account-primary"
                  >
                    {emailLoading ? (
                      <OrbitLoader inline size="xs" tone="light" label="Updating..." />
                    ) : (
                      'Verify & Update Email'
                    )}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Section 2: Security & Password */}
      <form
        onSubmit={passwordForm.handleSubmit(onChangePassword, toastFirstFormError)}
        className="account-card"
        noValidate
      >
        <div>
          <h2>Security &amp; Password</h2>
          <p className="account-card-sub">
            Update your account password to keep your Mobifys profile protected.
          </p>
        </div>

        <div className="account-field">
          <label htmlFor="user-current-password">Current Password</label>
          <div
            className={`account-field-input ${
              passwordForm.formState.errors.currentPassword ? 'has-error' : ''
            }`}
          >
            <Lock className="account-field-icon" size={15} />
            <input
              id="user-current-password"
              type={showCurrentPassword ? 'text' : 'password'}
              placeholder="Enter current password"
              aria-invalid={Boolean(passwordForm.formState.errors.currentPassword)}
              {...passwordForm.register('currentPassword', {
                required: 'Current password is required',
              })}
            />
            <button
              type="button"
              onClick={() => setShowCurrentPassword((visible) => !visible)}
              className="account-eye-btn"
              aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
            >
              {showCurrentPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {passwordForm.formState.errors.currentPassword && (
            <p className="account-field-error">
              {passwordForm.formState.errors.currentPassword.message}
            </p>
          )}
        </div>

        <div className="account-two-col">
          <div className="account-field">
            <label htmlFor="user-new-password">New Password</label>
            <div
              className={`account-field-input ${
                passwordForm.formState.errors.newPassword ? 'has-error' : ''
              }`}
            >
              <Lock className="account-field-icon" size={15} />
              <input
                id="user-new-password"
                type={showNewPassword ? 'text' : 'password'}
                maxLength={PASSWORD_MAX_LENGTH}
                placeholder="Minimum 8 characters"
                aria-invalid={Boolean(passwordForm.formState.errors.newPassword)}
                {...passwordForm.register('newPassword', {
                  ...strongPasswordRules('New password is required'),
                  onChange: () => {
                    if (passwordForm.getValues('confirmPassword')) {
                      void passwordForm.trigger('confirmPassword');
                    }
                  },
                })}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((visible) => !visible)}
                className="account-eye-btn"
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
              >
                {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <div className="account-password-rules-row">
              <span className={hasMinMaxLen ? 'met' : ''}>• 8–64 chars</span>
              <span className={hasUpperLower ? 'met' : ''}>• Upper &amp; lower</span>
              <span className={hasNumber ? 'met' : ''}>• Number</span>
              <span className={hasSymbol ? 'met' : ''}>• Special char</span>
            </div>
            {passwordForm.formState.errors.newPassword && (
              <p className="account-field-error">
                {passwordForm.formState.errors.newPassword.message}
              </p>
            )}
          </div>

          <div className="account-field">
            <label htmlFor="user-confirm-password">Confirm New Password</label>
            <div
              className={`account-field-input ${
                passwordForm.formState.errors.confirmPassword ? 'has-error' : ''
              }`}
            >
              <Lock className="account-field-icon" size={15} />
              <input
                id="user-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                maxLength={PASSWORD_MAX_LENGTH}
                placeholder="Re-enter new password"
                aria-invalid={Boolean(passwordForm.formState.errors.confirmPassword)}
                {...passwordForm.register(
                  'confirmPassword',
                  confirmPasswordRules(
                    () => passwordForm.getValues('newPassword'),
                    'Please confirm your new password'
                  )
                )}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((visible) => !visible)}
                className="account-eye-btn"
                aria-label={
                  showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                }
              >
                {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {passwordForm.formState.errors.confirmPassword && (
              <p className="account-field-error">
                {passwordForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>
        </div>

        <div className="account-card-actions">
          <button
            type="submit"
            disabled={passwordForm.formState.isSubmitting}
            className="btn-account-dark"
          >
            <Lock size={15} />
            {passwordForm.formState.isSubmitting ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
