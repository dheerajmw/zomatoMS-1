const rateLimit = require('express-rate-limit');
const Redis = require('redis');
const { getRedisClient } = require('../cache/redis');

/**
 * Create a custom rate limiter that uses Redis for distributed storage
 * @param {Object} options - Rate limiter options
 * @returns {Function} Express middleware
 */
const createRateLimiter = (options = {}) => {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    max = 100, // limit each IP to 100 requests per windowMs
    message = 'Too many requests from this IP, please try again later.',
    keyGenerator = (req) => req.ip,
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
  } = options;

  // Try to use Redis for distributed rate limiting
  let redisStore;
  try {
    const redisClient = getRedisClient();
    if (redisClient) {
      redisStore = new RedisStore(redisClient, windowMs);
    }
  } catch (error) {
    console.warn('Redis not available for rate limiting, falling back to memory store:', error.message);
  }

  return rateLimit({
    windowMs,
    max,
    message: {
      error: 'Too Many Requests',
      message,
      retryAfter: Math.ceil(windowMs / 1000),
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    skipSuccessfulRequests,
    skipFailedRequests,
    store: redisStore,
    handler: (req, res) => {
      res.status(429).json({
        error: 'Too Many Requests',
        message,
        retryAfter: Math.ceil(windowMs / 1000),
      });
    },
  });
};

/**
 * Redis store for express-rate-limit
 */
class RedisStore {
  constructor(redisClient, windowMs) {
    this.redis = redisClient;
    this.windowMs = windowMs;
  }

  async incr(key) {
    const now = Date.now();
    const pipeline = this.redis.pipeline();
    
    // Remove expired entries
    pipeline.zremrangebyscore(key, 0, now - this.windowMs);
    
    // Add current request
    pipeline.zadd(key, now, `${now}-${Math.random()}`);
    
    // Count requests in window
    pipeline.zcard(key);
    
    // Set expiration
    pipeline.expire(key, Math.ceil(this.windowMs / 1000));
    
    const results = await pipeline.exec();
    const count = results[2][1];
    
    return {
      totalHits: count,
      resetTime: now + this.windowMs,
    };
  }

  async decrement(key) {
    // Redis doesn't support decrementing sorted sets easily
    // For now, we'll just skip decrementing
    return;
  }

  async resetKey(key) {
    await this.redis.del(key);
  }
}

/**
 * Predefined rate limiters for different use cases
 */
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: 'Too many authentication attempts, please try again later.',
});

const passwordLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // limit each IP to 3 password reset requests per hour
  message: 'Too many password reset attempts, please try again later.',
});

const generalLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
});

const strictLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // limit each IP to 20 requests per windowMs
  message: 'Rate limit exceeded for this endpoint.',
});

module.exports = {
  createRateLimiter,
  authLimiter,
  passwordLimiter,
  generalLimiter,
  strictLimiter,
  RedisStore,
};
