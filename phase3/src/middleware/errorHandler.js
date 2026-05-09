const { logger, logError } = require('../utils/logger');

/**
 * Async handler wrapper to catch errors in async routes
 * @param {Function} fn - Async function to wrap
 * @returns {Function} Wrapped function
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Global error handler middleware
 * @param {Error} err - Error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error
  logError(err, {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: req.user?.user_id,
    body: req.body,
    params: req.params,
    query: req.query
  });

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    const message = 'Resource not found';
    error = { message, statusCode: 404 };
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const message = 'Duplicate field value entered';
    error = { message, statusCode: 400 };
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = { message, statusCode: 400 };
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid token';
    error = { message, statusCode: 401 };
  }

  if (err.name === 'TokenExpiredError') {
    const message = 'Token expired';
    error = { message, statusCode: 401 };
  }

  // Database errors
  if (err.code === '23505') { // Unique violation
    const message = 'Duplicate entry found';
    error = { message, statusCode: 409 };
  }

  if (err.code === '23503') { // Foreign key violation
    const message = 'Referenced resource not found';
    error = { message, statusCode: 400 };
  }

  if (err.code === '23502') { // Not null violation
    const message = 'Required field is missing';
    error = { message, statusCode: 400 };
  }

  // Validation errors from express-validator
  if (err.type === 'entity.parse.failed') {
    const message = 'Invalid JSON format';
    error = { message, statusCode: 400 };
  }

  // Rate limiting errors
  if (err.status === 429) {
    error = {
      message: 'Too many requests, please try again later',
      statusCode: 429,
      retryAfter: err.retryAfter
    };
  }

  // File upload errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    const message = 'File too large';
    error = { message, statusCode: 400 };
  }

  if (err.code === 'LIMIT_FILE_COUNT') {
    const message = 'Too many files uploaded';
    error = { message, statusCode: 400 };
  }

  // Payment gateway errors
  if (err.type === 'StripeCardError') {
    const message = `Payment error: ${err.message}`;
    error = { message, statusCode: 400 };
  }

  if (err.type === 'StripeRateLimitError') {
    const message = 'Payment service temporarily unavailable';
    error = { message, statusCode: 503 };
  }

  if (err.type === 'StripeInvalidRequestError') {
    const message = `Invalid payment request: ${err.message}`;
    error = { message, statusCode: 400 };
  }

  if (err.type === 'StripeAPIError') {
    const message = 'Payment service error';
    error = { message, statusCode: 502 };
  }

  if (err.type === 'StripeConnectionError') {
    const message = 'Payment service connection error';
    error = { message, statusCode: 502 };
  }

  if (err.type === 'StripeAuthenticationError') {
    const message = 'Payment authentication error';
    error = { message, statusCode: 500 };
  }

  // PayPal errors
  if (err.response && err.response.name === 'API_ERROR') {
    const message = 'Payment service error';
    error = { message, statusCode: 502 };
  }

  // Razorpay errors
  if (err.error && err.error.description) {
    const message = `Payment error: ${err.error.description}`;
    error = { message, statusCode: 400 };
  }

  // Default error
  const statusCode = error.statusCode || err.statusCode || 500;
  const message = error.message || 'Internal Server Error';

  // Don't expose stack trace in production
  const response = {
    success: false,
    error: statusCode >= 500 ? 'Internal Server Error' : message,
    message,
    statusCode
  };

  // Add stack trace in development
  if (process.env.NODE_ENV === 'development') {
    response.stack = err.stack;
    response.details = error;
  }

  // Add retry information for rate limiting
  if (error.retryAfter) {
    response.retryAfter = error.retryAfter;
    res.set('Retry-After', error.retryAfter);
  }

  res.status(statusCode).json(response);
};

/**
 * 404 handler
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const notFoundHandler = (req, res, next) => {
  const error = new Error(`Route ${req.originalUrl} not found`);
  error.statusCode = 404;
  next(error);
};

/**
 * Handle unhandled promise rejections
 */
process.on('unhandledRejection', (err, promise) => {
  logError(err, {
    type: 'unhandledRejection',
    promise: promise.toString()
  });
  
  // Close server gracefully in production
  if (process.env.NODE_ENV === 'production') {
    logger.error('Unhandled promise rejection. Shutting down...');
    process.exit(1);
  }
});

/**
 * Handle uncaught exceptions
 */
process.on('uncaughtException', (err) => {
  logError(err, {
    type: 'uncaughtException'
  });
  
  // Close server gracefully
  logger.error('Uncaught exception. Shutting down...');
  process.exit(1);
});

module.exports = {
  asyncHandler,
  errorHandler,
  notFoundHandler
};
