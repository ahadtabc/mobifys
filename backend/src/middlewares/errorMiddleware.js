// Error Middleware: handle 404 routes and global errors

import HTTP_STATUS from '../constants/httpStatus.js';
import { SYSTEM_MESSAGES } from '../constants/messages.js';

// --- Not Found ---
export const notFound = (req, res, next) => {
  const error = new Error(SYSTEM_MESSAGES.routeNotFound(req.originalUrl));
  res.status(HTTP_STATUS.NOT_FOUND);
  next(error);
};

// --- Error Handler ---
export const errorHandler = (err, req, res, _next) => {
  let statusCode =
    err.statusCode ||
    (res.statusCode === HTTP_STATUS.OK
      ? HTTP_STATUS.INTERNAL_SERVER_ERROR
      : res.statusCode);

  // Only operational errors (ApiError / Multer) expose their message.
  // Unknown errors are logged server-side and returned generically so
  // internals (stacks, upstream bodies, driver messages) never leak.
  const isOperational =
    err.name === 'ApiError' ||
    err.name === 'MulterError' ||
    (Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode < 500);
  let message = isOperational
    ? err.message || SYSTEM_MESSAGES.INTERNAL_SERVER_ERROR
    : SYSTEM_MESSAGES.INTERNAL_SERVER_ERROR;

  if (!isOperational && err.name !== 'CastError' && err.name !== 'ValidationError' && err.code !== 11000) {
    console.error(err);
  }

  // --- Known Error Mapping ---
  if (err.name === 'CastError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = SYSTEM_MESSAGES.invalidCast(err.path, err.value);
  } else if (err.name === 'ValidationError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(', ');
  } else if (err.code === 11000) {
    statusCode = HTTP_STATUS.CONFLICT;
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = SYSTEM_MESSAGES.duplicateField(field);
  } else if (err.name === 'MulterError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? SYSTEM_MESSAGES.FILE_SIZE_LIMIT
        : err.message;
  }

  // --- Error Response ---
  const payload = {
    success: false,
    message,
  };

  if (err.needsVerification) {
    payload.needsVerification = true;
  }

  if (err.authProvider) {
    payload.authProvider = err.authProvider;
  }

  if (err.code && typeof err.code === 'string') {
    payload.code = err.code;
  }

  res.status(statusCode).json(payload);
};
