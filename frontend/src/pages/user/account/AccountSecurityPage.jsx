// Account Security Page: manage user email (2-step OTP) and password

import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useForm, useWatch } from 'react-hook-form';
import { Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '@/api/axiosInstance';
import { setUser } from '@/redux/slices/authSlice';
import { getPasswordChecks } from '@/utils/formValidation';
import EmailChangeModal from './components/EmailChangeModal';
import ChangePasswordCard from './components/ChangePasswordCard';
import '@/styles/pages/user/account/accountShared.css';

export default function AccountSecurity() {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const isGoogleUser = Boolean(user?.isGoogleUser);

  const [currentEmail, setCurrentEmail] = useState(user?.email || '');
  const [currentEmailOtpSent, setCurrentEmailOtpSent] = useState(false);
  const [currentEmailOtp, setCurrentEmailOtp] = useState('');
  const [currentEmailVerified, setCurrentEmailVerified] = useState(false);
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);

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
        if (active && !err?.isBlockedLogout) toast.error('Failed to load security details');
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
  const passwordChecks = getPasswordChecks(watchedNewPassword);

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
      if (data.user) dispatch(setUser(data.user));
      setCurrentEmail(data.email);
      currentEmailForm.reset({ currentEmail: '' });
      newEmailForm.reset({ newEmail: '' });
      setCurrentEmailOtp('');
      setCurrentEmailOtpSent(false);
      setCurrentEmailVerified(false);
      setEmailOtp('');
      setEmailOtpSent(false);
      setIsEmailModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'OTP verification failed');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleRestartEmailChange = useCallback(() => {
    currentEmailForm.reset({ currentEmail: '' });
    newEmailForm.reset({ newEmail: '' });
    setCurrentEmailOtp('');
    setCurrentEmailOtpSent(false);
    setCurrentEmailVerified(false);
    setEmailOtp('');
    setEmailOtpSent(false);
  }, [currentEmailForm, newEmailForm]);

  const handleOpenEmailModal = () => {
    handleRestartEmailChange();
    setIsEmailModalOpen(true);
  };

  const handleCloseEmailModal = () => {
    if (emailLoading) return;
    handleRestartEmailChange();
    setIsEmailModalOpen(false);
  };

  useEffect(() => {
    if (!isEmailModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !emailLoading) {
        handleRestartEmailChange();
        setIsEmailModalOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isEmailModalOpen, emailLoading, handleRestartEmailChange]);

  const onChangePassword = async (values) => {
    try {
      const { data } = await axiosInstance.put('/user/profile/change-password', values);
      toast.success(data.message);
      passwordForm.reset();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    }
  };

  if (isGoogleUser) {
    return (
      <div className="account-page">
        <div className="account-page-header">
          <div>
            <h1>Account Security</h1>
            <p>Your account is authenticated with Google Sign-In.</p>
          </div>
        </div>

        <div className="account-card">
          <div>
            <h2>Managed by Google</h2>
            <p className="account-card-sub">
              Email address and password changes are not needed because you signed in with Google (
              {currentEmail || user?.email}).
            </p>
          </div>
          <div className="account-card-actions" style={{ justifyContent: 'flex-start' }}>
            <Link to="/profile" className="btn-account-primary">
              Back to My Profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="account-page">
      <div className="account-page-header">
        <div>
          <h1>Account Security</h1>
          <p>Manage your verified email address and update your account password.</p>
        </div>
      </div>

      <div className="account-card">
        <div className="account-email-card-head">
          <div>
            <h2>Change Email Address</h2>
            <p className="account-card-sub">
              Manage the verified email linked to your Mobifys account.
            </p>
          </div>
          <button type="button" onClick={handleOpenEmailModal} className="btn-account-dark">
            Update Email
          </button>
        </div>

        <div className="account-email-summary-row">
          <div className="account-email-summary-main">
            <Mail size={16} className="account-email-summary-icon" />
            <span className="account-email-summary-address">
              {currentEmail || 'No email set'}
            </span>
          </div>
          <span className="account-status-pill account-email-verified-pill">Existing Email</span>
        </div>
      </div>

      <EmailChangeModal
        isOpen={isEmailModalOpen}
        currentEmail={currentEmail}
        currentEmailVerified={currentEmailVerified}
        emailLoading={emailLoading}
        currentEmailForm={currentEmailForm}
        currentEmailOtpSent={currentEmailOtpSent}
        setCurrentEmailOtpSent={setCurrentEmailOtpSent}
        currentEmailOtp={currentEmailOtp}
        setCurrentEmailOtp={setCurrentEmailOtp}
        onSendCurrentEmailOtp={onSendCurrentEmailOtp}
        onVerifyCurrentEmail={handleVerifyCurrentEmail}
        newEmailForm={newEmailForm}
        emailOtpSent={emailOtpSent}
        setEmailOtpSent={setEmailOtpSent}
        emailOtp={emailOtp}
        setEmailOtp={setEmailOtp}
        onSendEmailOtp={onSendEmailOtp}
        onVerifyEmailChange={handleVerifyEmailChange}
        onRestartEmailChange={handleRestartEmailChange}
        onClose={handleCloseEmailModal}
      />

      <ChangePasswordCard
        passwordForm={passwordForm}
        passwordChecks={passwordChecks}
        onChangePassword={onChangePassword}
      />
    </div>
  );
}
