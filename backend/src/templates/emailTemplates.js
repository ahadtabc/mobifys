// Email Templates: build OTP verification and recovery email payloads

import { env } from '../config/env.js';

// --- Config ---
const DEFAULT_LOGO_URL =
  'https://pub-0d44d2d15a5645c597dadf9650ed7c9a.r2.dev/brand/mobifys-logo.png';

const getBrandLogoUrl = () =>
  env.r2?.publicUrl
    ? `${env.r2.publicUrl}/brand/mobifys-logo.png`
    : DEFAULT_LOGO_URL;

const OTP_CONTENT = {
  signup: {
    subject: 'Verify Your Mobifys Account',
    subtitle: 'Enter this 6-digit verification code to finish creating your Mobifys account.',
  },
  unblock_verify: {
    subject: 'Verify Your Unblocked Mobifys Account',
    subtitle:
      'Your account was recently unblocked by an administrator. Enter this 6-digit verification code to unlock your account and sign in.',
  },
  forgot_password: {
    subject: 'Reset Your Mobifys Password',
    subtitle: 'Use the security code below to reset your password and regain access.',
  },
  email_change: {
    subject: 'Confirm Your New Email Address',
    subtitle: 'Enter this code to confirm and link your new email address to Mobifys.',
  },
  current_email_verify: {
    subject: 'Verify Your Current Mobifys Email',
    subtitle: 'Confirm your current email address before switching to a new one.',
  },
  account_delete: {
    subject: 'Confirm Your Account Deletion',
    subtitle: 'Enter this verification code to move your Mobifys account to the 30-day Recycle Bin.',
  },
  admin_reset: {
    subject: 'Mobifys Admin Password Recovery Code',
    subtitle: 'Use this one-time recovery code to reset your Admin Console password.',
  },
};

const DEFAULT_OTP_CONTENT = {
  subject: 'Your Mobifys Verification Code',
  subtitle: 'Enter the one-time verification code below to continue.',
};

// --- Helpers ---
const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// --- OTP Email Builder ---
export const buildOtpEmail = (otp, purpose) => {
  const { subject, subtitle } = OTP_CONTENT[purpose] || DEFAULT_OTP_CONTENT;
  const logoUrl = getBrandLogoUrl();
  const cleanOtp = String(otp ?? '').trim();
  const formattedOtp =
    cleanOtp.length === 6 ? `${cleanOtp.slice(0, 3)} ${cleanOtp.slice(3)}` : cleanOtp;
  const preheader = `Your Mobifys code is ${formattedOtp}. It expires in 2 minutes.`;

  const text = [
    'Mobifys',
    '',
    subject,
    '',
    subtitle,
    '',
    `Verification code: ${formattedOtp}`,
    'Expires in: 2 minutes',
    '',
    "If you didn't request this email, you can safely ignore it.",
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">
    ${escapeHtml(preheader)}
  </div>
  <div style="background-color:#ffffff;padding:28px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:460px;margin:0 auto;border-collapse:collapse;">
      <tr>
        <td style="padding:8px 4px;">
          <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:24px;">
            <tr>
              <td style="vertical-align:middle;padding-right:8px;">
                <img src="${escapeHtml(logoUrl)}" alt="Mobifys" width="26" height="26" style="display:block;width:26px;height:26px;border-radius:6px;border:0;" />
              </td>
              <td style="vertical-align:middle;font-family:'Sora',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:19px;font-weight:700;letter-spacing:-0.035em;color:#111827;line-height:1;">
                mobifys<span style="color:#ff5722;">.</span>
              </td>
            </tr>
          </table>
          <h2 style="margin:0 0 8px;font-size:19px;font-weight:700;letter-spacing:-0.02em;color:#111827;">
            ${escapeHtml(subject)}
          </h2>
          <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#52525b;">
            ${escapeHtml(subtitle)}
          </p>
          <div style="background-color:#fafafa;border:1px solid #e4e4e7;border-radius:10px;padding:18px 20px;margin-bottom:20px;">
            <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:0.14em;color:#111827;">
              ${escapeHtml(formattedOtp)}
            </div>
          </div>
          <p style="margin:0 0 18px;font-size:12px;line-height:1.6;color:#71717a;">
            This code will expire in <strong style="color:#111827;">2 minutes</strong>. If you didn&rsquo;t request this email, there&rsquo;s nothing to worry about &mdash; you can safely ignore it.
          </p>
          <p style="margin:0;padding-top:14px;border-top:1px solid #f4f4f5;font-size:11px;line-height:1.5;color:#a1a1aa;">
            Mobifys Account Security &middot; Automated verification message
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`.trim();

  return { subject, text, html };
};
