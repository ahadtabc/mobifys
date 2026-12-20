// React Page: Contact & Support Desk — Renders Mobifys customer support channels (email,...

import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useSelector } from 'react-redux';
import {
  CheckCircle2,
  Clock,
  Headset,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import MobifysSelect from '@/components/common/MobifysSelect';
import { emailRules, nameRules, toastFirstFormError } from '@/utils/formValidation';
import '@/styles/infoPages.css';

// --- Config / Constants ---
const TOPIC_OPTIONS = [
  { value: 'Product & Order Support', label: 'Product & Order Support' },
  { value: 'Hardware Warranty & Repairs', label: 'Hardware Warranty & Repairs' },
  { value: 'Enterprise & Lab Bulk Orders', label: 'Enterprise & Lab Bulk Orders' },
  { value: 'Account & Payment Help', label: 'Account & Payment Help' },
];

export default function ContactPage() {
  // --- Component State & Hooks ---
  const { user } = useSelector((state) => state.auth);
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const [ticketCount, setTicketCount] = useState(1000);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      topic: 'Product & Order Support',
      message: '',
    },
    mode: 'onBlur',
    reValidateMode: 'onChange',
  });

  // --- Event Handlers (Clicks / Submits) ---
  const onSubmit = (values) => {
    const nextCount = ticketCount + 1;
    const referenceId = `MOB-${nextCount}`;
    setTicketCount(nextCount);
    setSubmittedTicket({
      referenceId,
      email: values.email.trim(),
      topic: values.topic,
    });
    toast.success(`Inquiry received (${referenceId}). Our team will reply shortly.`);
    reset({
      name: values.name.trim(),
      email: values.email.trim(),
      topic: 'Product & Order Support',
      message: '',
    });
  };

  // --- UI Render (JSX) ---
  return (
    <div className="store-info-page">
      <section className="info-hero-card">
        <span className="info-eyebrow">
          <Headset size={13} /> MOBIFYS SUPPORT DESK
        </span>
        <h1>We&apos;re Here to Help With Every Robot.</h1>
        <p>
          Reach out to our robotics specialists in Cochin for pre-purchase guidance, order
          updates, hardware warranty claims, or enterprise lab procurement.
        </p>
        <div className="info-hero-meta">
          <span>Response SLA: Under 4 business hours</span>
          <span>•</span>
          <span>Mon–Sat, 9:00 AM – 8:00 PM IST</span>
        </div>
      </section>

      <div className="contact-layout">
        <div className="info-card">
          <div>
            <h2>Direct Support Channels</h2>
            <p style={{ marginTop: '4px' }}>
              Connect directly with our customer care and engineering support teams.
            </p>
          </div>

          <div className="contact-channels">
            <div className="contact-channel-item">
              <div className="info-icon-badge">
                <Mail size={18} />
              </div>
              <div>
                <strong>Email Support</strong>
                <a href="mailto:support@mobifys.in">support@mobifys.in</a>
                <span>For order queries, invoices & technical help</span>
              </div>
            </div>

            <div className="contact-channel-item">
              <div className="info-icon-badge">
                <Phone size={18} />
              </div>
              <div>
                <strong>Helpline (India)</strong>
                <span>+91 90742 43208</span>
                <span>Priority desk for active orders & deliveries</span>
              </div>
            </div>

            <div className="contact-channel-item">
              <div className="info-icon-badge">
                <Clock size={18} />
              </div>
              <div>
                <strong>Support Hours</strong>
                <span>Monday – Saturday, 9:00 AM – 8:00 PM IST</span>
                <span>Closed on national public holidays</span>
              </div>
            </div>

            <div className="contact-channel-item">
              <div className="info-icon-badge">
                <MapPin size={18} />
              </div>
              <div>
                <strong>Mobifys Robotics Hub</strong>
                <span>Infopark Phase II, Kakkanad, Cochin, Kerala 682030</span>
                <span>Authorized warranty & calibration center</span>
              </div>
            </div>
          </div>
        </div>

        <div className="info-card">
          <div>
            <h2>Send Us a Message</h2>
            <p style={{ marginTop: '4px' }}>
              Share your question below and receive a support ticket reference immediately.
            </p>
          </div>

          {submittedTicket && (
            <div className="contact-success-banner" role="status">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
              <div>
                Ticket <strong>{submittedTicket.referenceId}</strong> logged under{' '}
                <strong>{submittedTicket.topic}</strong>. Confirmation details apply to{' '}
                {submittedTicket.email}.
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit, toastFirstFormError)}
            className="contact-form"
            noValidate
          >
            <div className="contact-form-row">
            <div className="info-field">
                <label htmlFor="contact-name">Full Name *</label>
                <input
                  id="contact-name"
                  type="text"
                  placeholder="Enter your full name"
                  className={errors.name ? 'has-error' : ''}
                  {...register('name', nameRules('Please enter your full name'))}
                />
                {errors.name && <span className="info-field-error">{errors.name.message}</span>}
              </div>

            <div className="info-field">
                <label htmlFor="contact-email">Email Address *</label>
                <input
                  id="contact-email"
                  type="email"
                  placeholder="Enter your email"
                  className={errors.email ? 'has-error' : ''}
                  {...register('email', emailRules('Please enter your email address'))}
                />
                {errors.email && <span className="info-field-error">{errors.email.message}</span>}
              </div>
            </div>

            <div className="info-field">
              <label htmlFor="contact-topic">Inquiry Topic</label>
              <Controller
                name="topic"
                control={control}
                render={({ field }) => (
                  <MobifysSelect
                    id="contact-topic"
                    variant="field"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    ariaLabel="Select inquiry topic"
                    options={TOPIC_OPTIONS}
                  />
                )}
              />
            </div>

            <div className="info-field">
              <label htmlFor="contact-message">Message *</label>
              <textarea
                id="contact-message"
                maxLength={800}
                placeholder="Tell us how we can help (include order ID or product model if applicable)..."
                className={errors.message ? 'has-error' : ''}
                {...register('message', {
                  validate: (value) => {
                    const clean = typeof value === 'string' ? value.trim() : '';
                    if (!clean) return 'Please enter your message';
                    if (clean.length < 10) return 'Message must be at least 10 characters';
                    return true;
                  },
                })}
              />
              {errors.message && (
                <span className="info-field-error">{errors.message.message}</span>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '11px',
                  color: '#6b7280',
                }}
              >
                <ShieldCheck size={14} color="#059669" /> Protected under Mobifys Privacy Policy
              </span>

              <button type="submit" disabled={isSubmitting} className="info-btn-primary">
                <Send size={14} /> Send Message
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
