// Razorpay Service: create test-mode orders and verify payment signatures

import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../../config/env.js';
import ApiError from '../../utils/ApiError.js';
import HTTP_STATUS from '../../constants/httpStatus.js';

const getRazorpayClient = () => {
  if (!env.razorpay.keyId || !env.razorpay.keySecret) {
    throw new ApiError(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      'Razorpay test keys are not configured'
    );
  }

  return new Razorpay({
    key_id: env.razorpay.keyId,
    key_secret: env.razorpay.keySecret,
  });
};

// Create a Razorpay order (amount must be in paise: INR * 100)
export const createRazorpayOrder = async ({ amountInInr, receipt }) => {
  const client = getRazorpayClient();
  const amountInPaise = Math.round(Number(amountInInr) * 100);

  if (!Number.isFinite(amountInPaise) || amountInPaise < 100) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Invalid Razorpay payment amount');
  }

  return client.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: String(receipt),
  });
};

// Verify HMAC SHA256 signature returned by Razorpay Checkout
export const verifyRazorpaySignature = ({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) => {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }

  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', env.razorpay.keySecret)
    .update(body)
    .digest('hex');

  return expectedSignature === razorpaySignature;
};