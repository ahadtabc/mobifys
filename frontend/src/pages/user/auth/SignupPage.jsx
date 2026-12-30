
// SignupPage: user registration form with mascot feedback

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { User, Mail, Phone, Lock, Eye, EyeOff, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance, { API_BASE_URL } from '@/api/axiosInstance';
import TimelessLoader from '@/components/common/TimelessLoader';
import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  confirmPasswordRules,
  emailRules,
  extractIndianDigits,
  getPasswordChecks,
  indianPhoneRules,
  nameRules,
  normalizeText,
  referralCodeRules,
  strongPasswordRules,
  toastAuthError,
  toastFirstFormError,
} from '@/utils/formValidation';
import { SplitStudioBotPanel } from './LoginMascots';
import { useBgParticles } from '@/utils/useBgParticles';
import './LoginPage.css';
import './SignupPage.css';

export default function UserSignup() {
  // --- State ---
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const stageRef = useRef(null);
  const rafRef = useRef(0);
  const { particleHandlers } = useBgParticles(stageRef);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // --- Form ---
  const {
    register,
    control,
    handleSubmit,
    getValues,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      referralCode: searchParams.get('ref') || '',
      agreed: false,
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  // --- Watched Fields ---
  const watchedName = useWatch({ control, name: 'name', defaultValue: '' });
  const watchedEmail = useWatch({ control, name: 'email', defaultValue: '' });
  const watchedPhone = useWatch({ control, name: 'phone', defaultValue: '' });
  const watchedPassword = useWatch({ control, name: 'password', defaultValue: '' });
  const watchedAgreed = useWatch({ control, name: 'agreed', defaultValue: false });

  const { hasMinMaxLen, hasUpperLower, hasNumber, hasSymbol } =
    getPasswordChecks(watchedPassword);

  // --- Effects ---
  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // --- Handlers ---
  const isTrackingField =
    focusedField === 'name' ||
    focusedField === 'email' ||
    focusedField === 'phone';

  const handleStageMouseMove = (event) => {
    const stageEl = stageRef.current;
    if (!stageEl || isTrackingField) return;

    const rect = stageEl.getBoundingClientRect();
    const normX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((event.clientY - rect.top) / rect.height) * 2 - 1;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      stageEl.style.setProperty(
        '--look-x',
        Math.max(-1, Math.min(1, normX)).toFixed(3)
      );
      stageEl.style.setProperty(
        '--look-y',
        Math.max(-1, Math.min(1, normY)).toFixed(3)
      );
    });
  };

  const handleStageMouseLeave = () => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    stageEl.style.setProperty('--look-x', '0');
    stageEl.style.setProperty('--look-y', '0');
  };

  // --- Submit ---
  const onSubmit = async (values) => {
    try {
      const { data } = await axiosInstance.post('/user/auth/signup', {
        name: normalizeText(values.name),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        password: values.password,
        confirmPassword: values.confirmPassword,
        referralCode: values.referralCode.trim(),
      });

      toast.success(data.message);

      navigate('/verify-otp', {
        state: { email: data.email },
      });
    } catch (err) {
      toastAuthError(err, 'Registration failed');
    }
  };

  const handleGoogleSSO = () => {
    window.location.replace(`${API_BASE_URL}/user/auth/google`);
  };

  // --- Derived State ---
  const hasAnyError = Boolean(
    errors.name ||
    errors.email ||
    errors.phone ||
    errors.password ||
    errors.confirmPassword ||
    errors.agreed
  );

  let mascotMood = 'idle';

  if (isSubmitting) {
    mascotMood = 'happy';
  } else if (focusedField === 'password') {
    mascotMood = showPass ? 'peek' : 'privacy';
  } else if (focusedField === 'confirmPassword') {
    mascotMood = showConfirmPass ? 'peek' : 'privacy';
  } else if (isTrackingField) {
    mascotMood = 'typing';
  } else if (hasAnyError) {
    mascotMood = 'error';
  }

  let trackLength = 0;

  if (focusedField === 'name') {
    trackLength = watchedName?.length || 0;
  } else if (focusedField === 'email') {
    trackLength = watchedEmail?.length || 0;
  } else if (focusedField === 'phone') {
    trackLength = watchedPhone?.length || 0;
  }

  const fieldLookX = Math.min(trackLength / 24, 1) * 1.4 - 0.7;

  const cardTrackStyle = isTrackingField
    ? { '--look-x': fieldLookX.toFixed(3), '--look-y': '0.35' }
    : undefined;

  // --- Field Registration ---
  const nameRegister = register('name', nameRules());
  const emailRegister = register('email', emailRules());

  const passwordRegister = register('password', {
    ...strongPasswordRules(),
    onChange: () => {
      if (getValues('confirmPassword')) {
        void trigger('confirmPassword');
      }
    },
  });

  const confirmPasswordRegister = register(
    'confirmPassword',
    confirmPasswordRules(() => getValues('password'))
  );

  const referralCodeRegister = register('referralCode', referralCodeRules());

  // --- Render ---
  return (
    <section
      ref={stageRef}
      className="auth-split-stage signup-split-stage bg-particle-surface"
      onPointerMove={(event) => {
        particleHandlers.onPointerMove(event);
        handleStageMouseMove(event);
      }}
      onPointerLeave={() => {
        particleHandlers.onPointerLeave();
        handleStageMouseLeave();
      }}
    >
      <div
        className="auth-split-card signup-split-card"
        style={cardTrackStyle}
      >
        {/* Mascot Panel */}
        <SplitStudioBotPanel
          mood={mascotMood}
          subtitle="Join Mobifys robotics marketplace"
        />

        {/* Registration Form */}
        <div className="auth-split-form-pane signup-form-pane">
          <header className="auth-form-header signup-form-header">
            <h1>Create Your Account</h1>
            <p>Join Mobifys robotics marketplace</p>
          </header>

          <form
            onSubmit={handleSubmit(onSubmit, toastFirstFormError)}
            className="login-card-form signup-card-form"
            noValidate
          >
            <div className="signup-form-grid">
              {/* Full Name */}
              <div className="login-field-group">
                <div className="signup-label-row">
                  <label
                    htmlFor="signup-name"
                    className="login-field-label"
                  >
                    FULL NAME
                  </label>
                  <span className="signup-char-count">
                    {watchedName.length}/{NAME_MAX_LENGTH}
                  </span>
                </div>

                <div
                  className={`login-input-pill signup-input-pill ${
                    focusedField === 'name' ? 'is-focused' : ''
                  } ${errors.name ? 'has-error' : ''}`}
                >
                  <User
                    className="login-input-icon"
                    size={16}
                    strokeWidth={1.8}
                  />

                  <input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    maxLength={NAME_MAX_LENGTH}
                    placeholder="Enter your full name"
                    aria-invalid={Boolean(errors.name)}
                    {...nameRegister}
                    onFocus={() => setFocusedField('name')}
                    onBlur={(event) => {
                      setFocusedField((prev) =>
                        prev === 'name' ? null : prev
                      );
                      nameRegister.onBlur(event);
                    }}
                  />
                </div>

                {errors.name && (
                  <p className="login-field-error">
                    {errors.name.message}
                  </p>
                )}
              </div>

              {/* Phone Number */}
              <div className="login-field-group">
                <label
                  htmlFor="signup-phone"
                  className="login-field-label"
                >
                  PHONE NUMBER
                </label>

                <div
                  className={`login-input-pill signup-input-pill signup-phone-pill ${
                    focusedField === 'phone' ? 'is-focused' : ''
                  } ${errors.phone ? 'has-error' : ''}`}
                >
                  <Phone
                    className="login-input-icon"
                    size={16}
                    strokeWidth={1.8}
                  />

                  <span className="signup-country-code">+91</span>

                  <Controller
                    name="phone"
                    control={control}
                    rules={indianPhoneRules()}
                    render={({ field }) => (
                      <input
                        id="signup-phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        value={field.value}
                        onChange={(e) =>
                          field.onChange(
                            extractIndianDigits(e.target.value)
                          )
                        }
                        onFocus={() => setFocusedField('phone')}
                        onBlur={() => {
                          setFocusedField((prev) =>
                            prev === 'phone' ? null : prev
                          );
                          field.onBlur();
                        }}
                        ref={field.ref}
                        placeholder="Enter 10-digit mobile number"
                        aria-invalid={Boolean(errors.phone)}
                      />
                    )}
                  />
                </div>

                {errors.phone && (
                  <p className="login-field-error">
                    {errors.phone.message}
                  </p>
                )}
              </div>

              {/* Email */}
              <div className="login-field-group signup-col-span-2">
                <label
                  htmlFor="signup-email"
                  className="login-field-label"
                >
                  EMAIL ADDRESS
                </label>

                <div
                  className={`login-input-pill signup-input-pill ${
                    focusedField === 'email' ? 'is-focused' : ''
                  } ${errors.email ? 'has-error' : ''}`}
                >
                  <Mail
                    className="login-input-icon"
                    size={16}
                    strokeWidth={1.8}
                  />

                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    maxLength={EMAIL_MAX_LENGTH}
                    placeholder="Enter your email"
                    aria-invalid={Boolean(errors.email)}
                    {...emailRegister}
                    onFocus={() => setFocusedField('email')}
                    onBlur={(event) => {
                      setFocusedField((prev) =>
                        prev === 'email' ? null : prev
                      );
                      emailRegister.onBlur(event);
                    }}
                  />
                </div>

                {errors.email && (
                  <p className="login-field-error">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Password */}
              <div className="login-field-group">
                <label
                  htmlFor="signup-password"
                  className="login-field-label"
                >
                  PASSWORD
                </label>

                <div
                  className={`login-input-pill signup-input-pill ${
                    focusedField === 'password' ? 'is-focused' : ''
                  } ${errors.password ? 'has-error' : ''}`}
                >
                  <Lock
                    className="login-input-icon"
                    size={16}
                    strokeWidth={1.8}
                  />

                  <input
                    id="signup-password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    maxLength={PASSWORD_MAX_LENGTH}
                    placeholder="Create a password"
                    aria-invalid={Boolean(errors.password)}
                    {...passwordRegister}
                    onFocus={() => setFocusedField('password')}
                    onBlur={(event) => {
                      setFocusedField((prev) =>
                        prev === 'password' ? null : prev
                      );
                      passwordRegister.onBlur(event);
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPass((prev) => !prev)}
                    className="login-eye-toggle"
                    aria-label={
                      showPass ? 'Hide password' : 'Show password'
                    }
                  >
                    {showPass ? (
                      <Eye size={16} strokeWidth={1.8} />
                    ) : (
                      <EyeOff size={16} strokeWidth={1.8} />
                    )}
                  </button>
                </div>

                {errors.password && (
                  <p className="login-field-error">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div className="login-field-group">
                <label
                  htmlFor="signup-confirm-password"
                  className="login-field-label"
                >
                  RE-ENTER PASSWORD
                </label>

                <div
                  className={`login-input-pill signup-input-pill ${
                    focusedField === 'confirmPassword' ? 'is-focused' : ''
                  } ${errors.confirmPassword ? 'has-error' : ''}`}
                >
                  <Lock
                    className="login-input-icon"
                    size={16}
                    strokeWidth={1.8}
                  />

                  <input
                    id="signup-confirm-password"
                    type={showConfirmPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    maxLength={PASSWORD_MAX_LENGTH}
                    placeholder="Re-enter your password"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    {...confirmPasswordRegister}
                    onFocus={() => setFocusedField('confirmPassword')}
                    onBlur={(event) => {
                      setFocusedField((prev) =>
                        prev === 'confirmPassword' ? null : prev
                      );
                      confirmPasswordRegister.onBlur(event);
                    }}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPass((prev) => !prev)
                    }
                    className="login-eye-toggle"
                    aria-label={
                      showConfirmPass
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                  >
                    {showConfirmPass ? (
                      <Eye size={16} strokeWidth={1.8} />
                    ) : (
                      <EyeOff size={16} strokeWidth={1.8} />
                    )}
                  </button>
                </div>

                {errors.confirmPassword && (
                  <p className="login-field-error">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              {/* Referral Code */}
              <div className="login-field-group signup-col-span-2">
                <label
                  htmlFor="signup-referral-code"
                  className="login-field-label"
                >
                  REFERRAL CODE (OPTIONAL)
                </label>

                <div className="login-input-pill signup-input-pill">
                  <input
                    id="signup-referral-code"
                    type="text"
                    autoComplete="off"
                    placeholder="e.g. MOB-A1B2C3"
                    {...referralCodeRegister}
                  />
                </div>
              </div>

              {/* Password Strength */}
              <div className="signup-password-meter signup-col-span-2">
                {(() => {
                  const checks = [
                    {
                      key: 'len',
                      label: '8–64 chars',
                      met: hasMinMaxLen,
                    },
                    {
                      key: 'case',
                      label: 'Upper & lower',
                      met: hasUpperLower,
                    },
                    {
                      key: 'num',
                      label: 'Number',
                      met: hasNumber,
                    },
                    {
                      key: 'sym',
                      label: 'Special char',
                      met: hasSymbol,
                    },
                  ];

                  const metCount = checks.filter((c) => c.met).length;

                  const strengthClass =
                    metCount === 4
                      ? 'is-strong'
                      : metCount >= 2
                        ? 'is-medium'
                        : metCount === 1
                          ? 'is-weak'
                          : '';

                  return (
                    <>
                      <div
                        className={`signup-strength-bars ${strengthClass}`}
                        aria-hidden="true"
                      >
                        {[0, 1, 2, 3].map((idx) => (
                          <span
                            key={idx}
                            className={`signup-strength-segment ${
                              idx < metCount ? 'is-filled' : ''
                            }`}
                          />
                        ))}
                      </div>

                      <div className="signup-password-rules">
                        {checks.map((item) => (
                          <span
                            key={item.key}
                            className={`signup-rule-chip ${
                              item.met ? 'met' : ''
                            }`}
                          >
                            <span
                              className="signup-rule-badge"
                              aria-hidden="true"
                            >
                              <Check size={10} strokeWidth={3} />
                            </span>
                            {item.label}
                          </span>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Terms */}
            <div className="signup-terms-wrapper">
              <label className="signup-terms-row">
                <input
                  type="checkbox"
                  className="login-remember-input"
                  {...register('agreed', {
                    validate: (value) =>
                      value ||
                      'Please agree to the Terms of Service & Privacy Policy',
                  })}
                />

                <span
                  className={`login-remember-box signup-terms-box ${
                    watchedAgreed ? 'is-checked' : ''
                  }`}
                  aria-hidden="true"
                >
                  {watchedAgreed && (
                    <Check size={11} strokeWidth={3} />
                  )}
                </span>

                <span>
                  I agree to mobifys{' '}
                  <Link to="/terms" className="login-accent-link">
                    Terms of Service
                  </Link>
                  ,{' '}
                  <Link
                    to="/privacy-policy"
                    className="login-accent-link"
                  >
                    Privacy Policy
                  </Link>
                </span>
              </label>

              {errors.agreed && (
                <p className="login-field-error">
                  {errors.agreed.message}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="signup-actions-row">
              <button
                type="submit"
                disabled={isSubmitting}
                className="login-submit-pill signup-submit-pill"
              >
                {isSubmitting ? (
                  <TimelessLoader
                    inline
                    size="xs"
                    tone="light"
                    label="Creating Account..."
                  />
                ) : (
                  'Create Account'
                )}
              </button>

              <div className="login-sso-divider signup-sso-divider">
                <span>or</span>
              </div>

              <button
                type="button"
                onClick={handleGoogleSSO}
                className="login-google-pill signup-google-pill"
              >
                <svg
                  className="login-google-icon"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.37-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Sign up with Google
              </button>
            </div>
          </form>

          {/* Footer */}
          <footer className="login-switch-footer signup-switch-footer">
            Already have an account?{' '}
            <Link to="/login" className="login-accent-link">
              Sign in
            </Link>
          </footer>
        </div>
      </div>
    </section>
  );
}
