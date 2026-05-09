const helmet = require('helmet');
const crypto = require('crypto');

/**
 * Security middleware configurations
 */

// Basic helmet configuration
const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      manifestSrc: ["'self'"],
      workerSrc: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
});

/**
 * Generate a random nonce for CSP
 */
const generateNonce = () => {
  return crypto.randomBytes(16).toString('base64');
};

/**
 * Custom CSP with nonce support
 */
const cspWithNonce = (req, res, next) => {
  const nonce = generateNonce();
  res.locals.nonce = nonce;
  
  const csp = helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", `'nonce-${nonce}'`, "https://fonts.googleapis.com"],
      scriptSrc: ["'self'", `'nonce-${nonce}'`],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  });

  return csp(req, res, next);
};

/**
 * Request ID middleware
 */
const requestId = (req, res, next) => {
  req.id = crypto.randomUUID();
  res.set('X-Request-ID', req.id);
  next();
};

/**
 * Security headers middleware
 */
const securityHeaders = (req, res, next) => {
  // Remove server information
  res.removeHeader('Server');
  res.removeHeader('X-Powered-By');
  
  // Additional security headers
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  });

  next();
};

/**
 * IP whitelist middleware
 */
const createIpWhitelist = (allowedIPs = []) => {
  return (req, res, next) => {
    const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
    
    if (allowedIPs.length === 0 || allowedIPs.includes(clientIP)) {
      next();
    } else {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied from this IP address',
      });
    }
  };
};

/**
 * API key authentication middleware
 */
const apiKeyAuth = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  const validApiKey = process.env.API_KEY;

  if (!validApiKey) {
    // If no API key is configured, skip this middleware
    return next();
  }

  if (!apiKey || apiKey !== validApiKey) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or missing API key',
    });
  }

  next();
};

/**
 * Request size limiter
 */
const requestSizeLimit = (maxSize = '10mb') => {
  return (req, res, next) => {
    const contentLength = req.headers['content-length'];
    
    if (contentLength) {
      const size = parseInt(contentLength, 10);
      const maxSizeBytes = parseSize(maxSize);
      
      if (size > maxSizeBytes) {
        return res.status(413).json({
          error: 'Request Entity Too Large',
          message: `Request size exceeds limit of ${maxSize}`,
        });
      }
    }
    
    next();
  };
};

/**
 * Parse size string to bytes
 */
const parseSize = (size) => {
  const units = {
    b: 1,
    kb: 1024,
    mb: 1024 * 1024,
    gb: 1024 * 1024 * 1024,
  };

  const match = size.toString().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/);
  
  if (!match) {
    throw new Error(`Invalid size format: ${size}`);
  }

  const [, value, unit = 'b'] = match;
  return parseFloat(value) * units[unit];
};

/**
 * CORS configuration for specific origins
 */
const corsConfig = {
  origin: (origin, callback) => {
    const allowedOrigins = process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'];
    
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-Request-ID', 'X-Total-Count'],
};

/**
 * Rate limiting by user ID instead of IP
 */
const createUserIdRateLimiter = (options = {}) => {
  const { windowMs = 15 * 60 * 1000, max = 100 } = options;
  
  return async (req, res, next) => {
    // Only apply to authenticated requests
    if (!req.user) {
      return next();
    }

    const key = `rate_limit:user:${req.user.user_id}`;
    
    try {
      const { setCache, getCache } = require('../cache/redis');
      const current = await getCache(key);
      const count = current ? parseInt(current.count) : 0;
      
      if (count >= max) {
        return res.status(429).json({
          error: 'Too Many Requests',
          message: 'User rate limit exceeded',
          retryAfter: Math.ceil(windowMs / 1000),
        });
      }

      // Increment counter
      await setCache(key, { count: count + 1, timestamp: Date.now() }, Math.ceil(windowMs / 1000));
      
      next();
    } catch (error) {
      // If Redis fails, allow the request
      console.error('Rate limiting error:', error);
      next();
    }
  };
};

module.exports = {
  helmetConfig,
  cspWithNonce,
  generateNonce,
  requestId,
  securityHeaders,
  createIpWhitelist,
  apiKeyAuth,
  requestSizeLimit,
  parseSize,
  corsConfig,
  createUserIdRateLimiter,
};
