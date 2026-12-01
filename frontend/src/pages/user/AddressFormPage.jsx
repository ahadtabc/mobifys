import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { MapPin, Save, Home, ChevronRight, Search, Loader2, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import axiosInstance from '../../api/axiosInstance';
import MobifysSelect from '../../components/MobifysSelect';
import {
  ADDRESS_LABELS,
  ADDRESS_MAX_LENGTH,
  CITY_MAX_LENGTH,
  INDIAN_STATES,
  STREET_MAX_LENGTH,
  addressLineRules,
  cityRules,
  extractIndianDigits,
  extractPinDigits,
  indianPhoneRules,
  normalizeText,
  pinRules,
  stateRules,
  streetRules,
  toastFirstFormError,
} from '../../utils/formValidation';
import './AddressFormPage.css';

export default function AddressFormPage() {
  const { id } = useParams(); // Present when editing an existing address
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [pendingAddressValues, setPendingAddressValues] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pinLookupLoading, setPinLookupLoading] = useState(false);
  const [pinLookupStatus, setPinLookupStatus] = useState(null);
  const lastResolvedPinRef = useRef('');
  const lookupAbortRef = useRef(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    defaultValues: {
      label: 'Home',
      address: '',
      street: '',
      city: '',
      state: '',
      pin: '',
      phone: '',
      isDefault: false,
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  const watchedLabel = useWatch({ control, name: 'label', defaultValue: 'Home' });
  const watchedPin = useWatch({ control, name: 'pin', defaultValue: '' });

  useEffect(() => {
    return () => {
      lookupAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    axiosInstance
      .get('/user/addresses')
      .then(({ data }) => {
        const found = data.addresses.find((a) => a._id === id);
        if (found) {
          const existingPin = extractPinDigits(found.pin);
          lastResolvedPinRef.current = existingPin;
          reset({
            label: found.label || 'Home',
            address: found.address || '',
            street: found.street || '',
            city: found.city || '',
            state: found.state || '',
            pin: existingPin,
            phone: extractIndianDigits(found.phone),
            isDefault: Boolean(found.isDefault),
          });
        }
      })
      .catch((err) => {
        if (!err?.isBlockedLogout) toast.error('Failed to load address');
      });
  }, [id, isEdit, reset]);

  const lookupPinDetails = async (pinValue) => {
    const cleanPin = extractPinDigits(pinValue);
    if (!/^[1-9]\d{5}$/.test(cleanPin)) {
      return;
    }

    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;

    try {
      setPinLookupLoading(true);
      setPinLookupStatus({ type: 'loading', message: 'Looking up city and state...' });

      const { data } = await axiosInstance.get(`/user/addresses/pincode/${cleanPin}`, {
        signal: controller.signal,
      });

      if (data.city) {
        setValue('city', data.city, { shouldValidate: true, shouldDirty: true });
      }
      if (data.state && INDIAN_STATES.includes(data.state)) {
        setValue('state', data.state, { shouldValidate: true, shouldDirty: true });
      }

      clearErrors('pin');
      const locationLabel = [data.area, data.city, data.state].filter(Boolean).join(', ');
      setPinLookupStatus({
        type: 'success',
        message: locationLabel ? `Detected: ${locationLabel}` : 'PIN code verified',
      });
      toast.success(
        `PIN verified: ${[data.city, data.state].filter(Boolean).join(', ')}`,
        { id: 'pincode-lookup' }
      );
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
        return;
      }
      const message = err.response?.data?.message || 'Could not look up PIN code';
      if (err.response?.status === 404) {
        setError('pin', { type: 'manual', message });
      }
      setPinLookupStatus({ type: 'error', message });
      toast.error(message, { id: 'pincode-lookup' });
    } finally {
      if (lookupAbortRef.current === controller) {
        setPinLookupLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!showUpdateModal) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        setShowUpdateModal(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showUpdateModal, loading]);

  const saveAddress = async (values) => {
    const formValues = values || pendingAddressValues || getValues();
    const payload = {
      label: formValues.label,
      address: normalizeText(formValues.address),
      street: normalizeText(formValues.street),
      city: normalizeText(formValues.city),
      state: formValues.state,
      pin: formValues.pin.trim(),
      phone: formValues.phone.trim(),
      isDefault: Boolean(formValues.isDefault),
    };

    try {
      setLoading(true);
      if (isEdit) {
        const { data } = await axiosInstance.put(`/user/addresses/${id}`, payload);
        toast.success(data.message);
      } else {
        const { data } = await axiosInstance.post('/user/addresses', payload);
        toast.success(data.message);
      }
      setShowUpdateModal(false);
      window.dispatchEvent(new Event('addresses-updated'));
      navigate('/profile/addresses');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save address');
    } finally {
      setLoading(false);
    }
  };

  const onValidSubmit = async (values) => {
    if (isEdit) {
      setPendingAddressValues(values);
      setShowUpdateModal(true);
      return;
    }

    await saveAddress(values);
  };

  return (
    <div className="edit-profile-container">
      <nav className="edit-profile-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/">
              <Home size={14} />
              Home
            </Link>
          </li>
          <li className="edit-profile-breadcrumb-separator" aria-hidden="true">
            <ChevronRight size={14} />
          </li>
          <li>
            <Link to="/profile">Profile</Link>
          </li>
          <li className="edit-profile-breadcrumb-separator" aria-hidden="true">
            <ChevronRight size={14} />
          </li>
          <li>
            <Link to="/profile/addresses">Manage Addresses</Link>
          </li>
          <li className="edit-profile-breadcrumb-separator" aria-hidden="true">
            <ChevronRight size={14} />
          </li>
          <li>
            <span aria-current="page">{isEdit ? 'Edit Address' : 'Add New Address'}</span>
          </li>
        </ol>
      </nav>

      <div className="profile-page-title">
        <h1>
          <MapPin
            size={22}
            color="#ff5722"
            style={{ verticalAlign: 'middle', marginRight: '8px' }}
          />
          {isEdit ? 'Edit Delivery Address' : 'Add New Address'}
        </h1>
        <p>
          Enter your complete flat/building, street address, 6-digit PIN code (to auto-fill
          town/city and state), and Indian mobile number.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onValidSubmit, toastFirstFormError)}
        className="edit-section-card"
        noValidate
      >
        <div className={`edit-field-group ${errors.address ? 'has-error' : ''}`}>
          <label htmlFor="address-line">Flat, House No., Building, Apartment *</label>
          <input
            id="address-line"
            type="text"
            maxLength={ADDRESS_MAX_LENGTH}
            placeholder="Plot 42, Cyber Heights"
            className="edit-input"
            aria-invalid={Boolean(errors.address)}
            {...register('address', addressLineRules())}
          />
          {errors.address && <p className="address-field-error">{errors.address.message}</p>}
        </div>

        <div className={`edit-field-group ${errors.street ? 'has-error' : ''}`}>
          <label htmlFor="address-street">Street Address / Area / Locality *</label>
          <input
            id="address-street"
            type="text"
            maxLength={STREET_MAX_LENGTH}
            placeholder="Nilambur Road, Near Town Hall"
            className="edit-input"
            aria-invalid={Boolean(errors.street)}
            {...register('street', streetRules())}
          />
          {errors.street && <p className="address-field-error">{errors.street.message}</p>}
        </div>

        <div className="two-col-fields">
          <div className={`edit-field-group ${errors.pin ? 'has-error' : ''}`}>
            <label htmlFor="address-pin">PIN Code *</label>
            <div className="address-pin-wrap">
              <Controller
                name="pin"
                control={control}
                rules={pinRules()}
                render={({ field }) => (
                  <input
                    id="address-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={field.value}
                    onChange={(e) => {
                      const cleanPin = extractPinDigits(e.target.value);
                      field.onChange(cleanPin);
                      if (cleanPin.length < 6) {
                        lookupAbortRef.current?.abort();
                        lastResolvedPinRef.current = '';
                        setPinLookupLoading(false);
                        setPinLookupStatus(null);
                      } else if (
                        /^[1-9]\d{5}$/.test(cleanPin) &&
                        cleanPin !== lastResolvedPinRef.current
                      ) {
                        lastResolvedPinRef.current = cleanPin;
                        void lookupPinDetails(cleanPin);
                      }
                    }}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    placeholder="679338"
                    className="edit-input address-pin-input"
                    aria-invalid={Boolean(errors.pin)}
                  />
                )}
              />
              <button
                type="button"
                className="address-pin-lookup-btn"
                onClick={() => {
                  lastResolvedPinRef.current = watchedPin;
                  void lookupPinDetails(watchedPin);
                }}
                disabled={pinLookupLoading || !/^[1-9]\d{5}$/.test(watchedPin)}
                title="Auto-fill city and state from PIN code"
                aria-label="Lookup PIN code"
              >
                {pinLookupLoading ? (
                  <Loader2 size={15} className="address-pin-spin" />
                ) : (
                  <Search size={15} />
                )}
              </button>
            </div>
            {errors.pin && <p className="address-field-error">{errors.pin.message}</p>}
            {!errors.pin && pinLookupStatus && (
              <p
                className={`address-pin-hint ${
                  pinLookupStatus.type === 'success'
                    ? 'is-success'
                    : pinLookupStatus.type === 'error'
                      ? 'is-error'
                      : ''
                }`}
              >
                {pinLookupStatus.type === 'success' && <CheckCircle2 size={12} />}
                <span>{pinLookupStatus.message}</span>
              </p>
            )}
          </div>

          <div className={`edit-field-group ${errors.phone ? 'has-error' : ''}`}>
            <label htmlFor="address-phone">Phone Number *</label>
            <div className="address-phone-wrap">
              <span className="address-phone-prefix">+91</span>
              <Controller
                name="phone"
                control={control}
                rules={indianPhoneRules({ requiredMessage: 'Contact phone is required' })}
                render={({ field }) => (
                  <input
                    id="address-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={field.value}
                    onChange={(e) => field.onChange(extractIndianDigits(e.target.value))}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    placeholder="9847012345"
                    className="edit-input address-phone-input"
                    aria-invalid={Boolean(errors.phone)}
                  />
                )}
              />
            </div>
            {errors.phone && <p className="address-field-error">{errors.phone.message}</p>}
          </div>
        </div>

        <div className="two-col-fields">
          <div className={`edit-field-group ${errors.city ? 'has-error' : ''}`}>
            <label htmlFor="address-city">Town / City *</label>
            <input
              id="address-city"
              type="text"
              maxLength={CITY_MAX_LENGTH}
              placeholder="Malappuram"
              className="edit-input"
              aria-invalid={Boolean(errors.city)}
              {...register('city', cityRules())}
            />
            {errors.city && <p className="address-field-error">{errors.city.message}</p>}
          </div>

          <div className={`edit-field-group ${errors.state ? 'has-error' : ''}`}>
            <label htmlFor="address-state">State *</label>
            <Controller
              name="state"
              control={control}
              rules={stateRules()}
              render={({ field }) => (
                <MobifysSelect
                  id="address-state"
                  variant="field"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  hasError={Boolean(errors.state)}
                  placeholder="Select State"
                  ariaLabel="Select state or union territory"
                  options={INDIAN_STATES.map((stateName) => ({
                    value: stateName,
                    label: stateName,
                  }))}
                />
              )}
            />
            {errors.state && <p className="address-field-error">{errors.state.message}</p>}
          </div>
        </div>

        <div className="edit-field-group">
          <label>Address Label</label>
          <div className="label-options-grid">
            {ADDRESS_LABELS.map((lbl) => (
              <label
                key={lbl}
                className={
                  watchedLabel === lbl ? 'label-option-card selected' : 'label-option-card'
                }
              >
                <input
                  type="radio"
                  value={lbl}
                  {...register('label')}
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            style={{ accentColor: '#ff5722', width: '16px', height: '16px' }}
            {...register('isDefault')}
          />
          <span>Make this my default delivery address</span>
        </label>

        <div className="edit-bottom-bar">
          <Link to="/profile/addresses" className="btn-secondary-outline">
            Cancel
          </Link>
          <button type="submit" disabled={loading} className="btn-orange-action">
            <Save size={14} /> {loading ? 'Saving...' : isEdit ? 'Update Address' : 'Save Address'}
          </button>
        </div>
      </form>

      {showUpdateModal && (
        <div
          className="edit-profile-confirm-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget && !loading) {
              setShowUpdateModal(false);
            }
          }}
        >
          <div
            className="edit-profile-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="update-address-title"
            aria-describedby="update-address-description"
          >
            <div className="edit-profile-confirm-icon">
              <Save size={23} />
            </div>
            <h2 id="update-address-title">Update address?</h2>
            <p id="update-address-description">
              Save changes to your <strong>{watchedLabel}</strong> delivery address?
            </p>
            <div className="edit-profile-confirm-actions">
              <button
                type="button"
                className="edit-profile-confirm-cancel"
                onClick={() => setShowUpdateModal(false)}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="edit-profile-confirm-submit"
                onClick={() => saveAddress()}
                disabled={loading}
              >
                {loading ? 'Updating...' : 'Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
