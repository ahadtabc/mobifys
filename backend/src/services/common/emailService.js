// Email Service: create SMTP transporter and send OTP emails

import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { buildOtpEmail } from '../../templates/emailTemplates.js';

// --- Transporter Setup ---
let cachedTransporter = null;

const getTransporter = () => {
  if (!cachedTransporter) {
    const auth = {
      user: env.email.user,
      pass: env.email.pass,
    };

    if (env.email.smtpHost) {
      const port = env.email.smtpPort || 587;
      cachedTransporter = nodemailer.createTransport({
        host: env.email.smtpHost,
        port,
        secure: env.email.smtpSecure || port === 465,
        pool: true,
        auth,
      });
    } else {
      cachedTransporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        pool: true,
        auth,
      });
    }
  }
  return cachedTransporter;
};

// --- Send Email ---
export const sendOtpEmail = async (toEmail, otp, purpose) => {
  const { subject, text, html } = buildOtpEmail(otp, purpose);

  if (!env.email.user || !env.email.pass || env.email.user === 'your_email@gmail.com') {
    // Fail closed in production: never emit OTPs to logs outside local dev.
    if (env.isProd) {
      throw new Error('Email service is not configured');
    }
    console.log(`\n========================================`);
    console.log(`[DEV OTP] To: ${toEmail} | Purpose: ${purpose}`);
    console.log(`[DEV OTP] 6-Digit Code: ${otp}`);
    console.log(`========================================\n`);
    return;
  }

  const fromAddress = env.email.fromAddress || env.email.user;
  const fromDomain = fromAddress.split('@')[1] || 'gmail.com';
  const fromName = env.email.fromName || 'Mobifys';

  await getTransporter().sendMail({
    from: `"${fromName}" <${fromAddress}>`,
    replyTo: env.email.replyTo || fromAddress,
    to: toEmail,
    subject,
    text,
    html,
    messageId: `<${crypto.randomUUID()}@${fromDomain}>`,
    headers: {
      'X-Auto-Response-Suppress': 'OOF, AutoReply',
    },
  });
};
