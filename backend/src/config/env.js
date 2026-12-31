// Environment Config: load env variables, origin helpers, and secret validation

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// --- Helpers ---
const MIN_SECRET_LENGTH = 32;
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1']);
const TUNNEL_SUFFIXES = [
  '.devtunnels.ms',
  '.ngrok-free.app',
  '.ngrok.io',
  '.trycloudflare.com',
  '.loca.lt',
];

const parseCsv = (value = '') =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const getFirstHeaderValue = (value = '') => String(value).split(',')[0].trim();

const clientUrls = parseCsv(process.env.CLIENT_URL).map((url) => url.replace(/\/+$/, ''));

const port = Number(process.env.PORT) || 3001;
const isProd = process.env.NODE_ENV === 'production';

// --- Configuration ---
export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port,
  mongoUri: process.env.MONGO_URI || '',
  clientUrl: clientUrls[0] || '',
  clientUrls,
  corsAllowedHosts: parseCsv(process.env.CORS_ALLOWED_HOSTS),

  jwt: {
    userAccessSecret: process.env.JWT_USER_ACCESS_SECRET || '',
    userRefreshSecret: process.env.JWT_USER_REFRESH_SECRET || '',
    adminAccessSecret: process.env.JWT_ADMIN_ACCESS_SECRET || '',
    adminRefreshSecret: process.env.JWT_ADMIN_REFRESH_SECRET || '',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    rememberRefreshExpiresIn: process.env.JWT_REMEMBER_REFRESH_EXPIRES_IN || '30d',
  },

  cookieSecret: process.env.COOKIE_SECRET || '',

  email: {
    user: process.env.EMAIL_USER || '',
    pass: process.env.EMAIL_PASS || '',
    fromName: process.env.EMAIL_FROM_NAME || 'Mobifys',
    fromAddress: process.env.EMAIL_FROM || process.env.EMAIL_USER || '',
    replyTo: process.env.EMAIL_REPLY_TO || process.env.EMAIL_USER || '',
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.SMTP_PORT) || 0,
    smtpSecure: process.env.SMTP_SECURE === 'true',
  },

  r2: {
    endpoint: (process.env.R2_ENDPOINT || '').replace(/\/+$/, ''),
    region: process.env.R2_REGION || 'auto',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    bucketName: process.env.R2_BUCKET_NAME || '',
    publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl:
      process.env.GOOGLE_CALLBACK_URL ||
      (isProd
        ? '/api/user/auth/google/callback'
        : `http://localhost:${port}/api/user/auth/google/callback`),
  },
    razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
  },
};

// --- Origin Resolution ---
export const isTunnelHostname = (hostname = '') => {
  const lower = hostname.toLowerCase();
  return TUNNEL_SUFFIXES.some((suffix) => lower.endsWith(suffix));
};

export const isAllowedOrigin = (origin) => {
  if (!origin) return false;
  if (env.clientUrls.includes(origin)) return true;
  try {
    const { hostname } = new URL(origin);
    const lower = hostname.toLowerCase();
    if (LOCAL_HOSTNAMES.has(lower)) return true;
    return env.corsAllowedHosts.some((rule) =>
      rule.startsWith('.') ? lower.endsWith(rule) || lower === rule.slice(1) : lower === rule
    );
  } catch {
    return false;
  }
};

export const resolveRequestOrigin = (req) => {
  if (!req?.get) return '';
  const forwardedHost = getFirstHeaderValue(req.get('x-forwarded-host'));
  const rawHost = forwardedHost || getFirstHeaderValue(req.get('host'));
  if (!rawHost) return '';

  const [rawHostname, rawPort] = rawHost.split(':');
  const hostname = (rawHostname || '').toLowerCase();
  if (!hostname) return '';

  const forwardedProto = getFirstHeaderValue(req.get('x-forwarded-proto')).toLowerCase();
  const isTunnel = isTunnelHostname(hostname);
  const proto =
    forwardedProto === 'https' || req.secure || isTunnel
      ? 'https'
      : req.protocol || 'http';

  const normalizedHost = isTunnel ? hostname : rawPort ? `${hostname}:${rawPort}` : hostname;

  try {
    const normalizedOrigin = new URL(`${proto}://${normalizedHost}`).origin;
    return isAllowedOrigin(normalizedOrigin) ? normalizedOrigin : '';
  } catch {
    return '';
  }
};

export const resolveGoogleCallbackUrl = (req) => {
  const origin = resolveRequestOrigin(req);
  if (origin) {
    try {
      const { hostname } = new URL(origin);
      if (!LOCAL_HOSTNAMES.has(hostname.toLowerCase())) {
        return `${origin}/api/user/auth/google/callback`;
      }
    } catch {
    }
  }
  return env.google.callbackUrl;
};

export const resolveClientBaseUrl = (req) => {
  if (env.clientUrl) return env.clientUrl;
  const origin = resolveRequestOrigin(req);
  if (origin) {
    try {
      const { hostname } = new URL(origin);
      if (!LOCAL_HOSTNAMES.has(hostname.toLowerCase())) {
        return origin;
      }
    } catch {
    }
  }
  if (req?.get?.('x-forwarded-host')) return '';
  return env.isProd ? '' : 'http://localhost:5173';
};

// --- Validation ---
export const assertAuthEnv = () => {
  const requiredSecrets = [
    ['JWT_USER_ACCESS_SECRET', env.jwt.userAccessSecret],
    ['JWT_USER_REFRESH_SECRET', env.jwt.userRefreshSecret],
    ['JWT_ADMIN_ACCESS_SECRET', env.jwt.adminAccessSecret],
    ['JWT_ADMIN_REFRESH_SECRET', env.jwt.adminRefreshSecret],
    ['COOKIE_SECRET', env.cookieSecret],
  ];

  for (const [name, value] of requiredSecrets) {
    if (!value || value.length < MIN_SECRET_LENGTH) {
      throw new Error(`${name} must be set and at least ${MIN_SECRET_LENGTH} characters`);
    }
  }

  const secretValues = requiredSecrets.map(([, value]) => value);
  if (new Set(secretValues).size !== secretValues.length) {
    throw new Error('JWT and cookie secrets must all be distinct cryptographic values');
  }
};
