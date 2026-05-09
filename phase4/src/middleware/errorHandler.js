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
    partnerId: req.user?.partner_id,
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

  // Google Maps API errors
  if (err.code === 'INVALID_REQUEST') {
    const message = 'Invalid location request';
    error = { message, statusCode: 400 };
  }

  if (err.code === 'OVER_QUERY_LIMIT') {
    const message = 'Location service temporarily unavailable';
    error = { message, statusCode: 503 };
  }

  if (err.code === 'REQUEST_DENIED') {
    const message = 'Location service access denied';
    error = { message, statusCode: 403 };
  }

  // WebSocket errors
  if (err.type === 'WebSocketError') {
    const message = 'WebSocket connection error';
    error = { message, statusCode: 500 };
  }

  // Redis errors
  if (err.code === 'ECONNREFUSED') {
    const message = 'Real-time service temporarily unavailable';
    error = { message, statusCode: 503 };
  }

  // Location validation errors
  if (err.message && err.message.includes('coordinates out of range')) {
    const message = 'Invalid coordinates provided';
    error = { message, statusCode: 400 };
  }

  if (err.message && err.message.includes('Invalid location')) {
    const message = 'Invalid location data';
    error = { message, statusCode: 400 };
  }

  // Partner status errors
  if (err.message && err.message.includes('must be active to go online')) {
    const message = 'Partner must be active to go online';
    error = { message, statusCode: 400 };
  }

  if (err.message && err.message.includes('must be verified to go online')) {
    const message = 'Partner must be verified to go online';
    error = { message, statusCode: 403 };
  }

  // Assignment errors
  if (err.message && err.message.includes('No active assignments')) {
    const message = 'No active delivery assignments';
    error = { message, statusCode: 404 };
  }

  if (err.message && err.message.includes('Assignment not found')) {
    const message = 'Delivery assignment not found';
    error = { message, statusCode: 404 };
  }

  // Tracking errors
  if (err.message && err.message.includes('No location data available')) {
    const message = 'No location data available for tracking';
    error = { message, statusCode: 404 };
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
