// Error Middleware: handle 404 routes and global errors

// --- Not Found ---
export const notFound = (req, res, next) => {
  const error = new Error(`Route Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

// --- Error Handler ---
export const errorHandler = (err, req, res, next) => {
  let statusCode =
    err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);

  let message = err.message || 'Internal Server Error';

  // --- Known Error Mapping ---
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(', ');
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `${field} already exists`;
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file must be under 2 MB'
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
