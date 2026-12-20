// Cloudflare R2 Client: sign and send S3-compatible upload/delete requests

import crypto from 'crypto';
import { env } from './env.js';

// --- Helpers ---
const sha256Hex = (data) =>
  crypto.createHash('sha256').update(data).digest('hex');

const hmac = (key, data) =>
  crypto.createHmac('sha256', key).update(data).digest();

const hmacHex = (key, data) =>
  crypto.createHmac('sha256', key).update(data).digest('hex');

const encodeObjectKey = (key = '') =>
  String(key)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

// --- Configuration Check ---
export const hasValidR2Config = () =>
  Boolean(
    env.r2.endpoint &&
      env.r2.accessKeyId &&
      env.r2.secretAccessKey &&
      env.r2.bucketName &&
      env.r2.publicUrl
  );

// --- Signed Request ---
export const sendR2Request = async ({
  method,
  key,
  body = Buffer.alloc(0),
  contentType = '',
}) => {
  if (!hasValidR2Config()) {
    throw new Error('Cloudflare R2 storage is not configured');
  }

  const endpointUrl = new URL(env.r2.endpoint);
  const encodedKey = encodeObjectKey(key);
  const canonicalUri = `/${encodeURIComponent(env.r2.bucketName)}/${encodedKey}`;
  const targetUrl = `${endpointUrl.origin}${canonicalUri}`;

  const payload = Buffer.isBuffer(body) ? body : Buffer.from(body || '');
  const payloadHash = sha256Hex(payload);
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = env.r2.region || 'auto';
  const service = 's3';

  const headerPairs = [
    ['host', endpointUrl.host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];

  if (contentType) {
    headerPairs.push(['content-type', contentType]);
  }

  headerPairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

  const canonicalHeaders = headerPairs
    .map(([name, value]) => `${name}:${String(value).trim()}\n`)
    .join('');
  const signedHeaders = headerPairs.map(([name]) => name).join(';');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmac(`AWS4${env.r2.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmacHex(kSigning, stringToSign);

  const headers = {
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${env.r2.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };

  if (contentType) {
    headers['Content-Type'] = contentType;
  }

  const response = await fetch(targetUrl, {
    method: method.toUpperCase(),
    headers,
    body: method.toUpperCase() === 'PUT' ? payload : undefined,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    // Log upstream detail server-side; throw a generic operational error.
    console.error(
      `Cloudflare R2 ${method.toUpperCase()} failed (${response.status}): ${errText || response.statusText}`
    );
    throw new Error('Object storage request failed');
  }

  return response;
};

// --- Public API ---
export const putR2Object = ({ key, body, contentType }) =>
  sendR2Request({ method: 'PUT', key, body, contentType });

export const deleteR2Object = ({ key }) =>
  sendR2Request({ method: 'DELETE', key });
