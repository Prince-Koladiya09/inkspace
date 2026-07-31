const rateLimit = require('express-rate-limit');

/**
 * Rate limiting middleware
 * Uses in-memory store by default (works without Redis)
 * To use Redis: npm install rate-limit-redis ioredis
 * then pass store option
 */

// ── Rate limit tiers ────────────────────────────────────────────
const TIERS = {
  auth:   { windowMs: 15 * 60 * 1000, max: 20,  name: 'auth' },
  api:    { windowMs: 15 * 60 * 1000, max: 200,  name: 'api' },
  upload: { windowMs: 60 * 60 * 1000, max: 50,   name: 'upload' },
  search: { windowMs:      60 * 1000, max: 60,   name: 'search' },
  strict: { windowMs: 15 * 60 * 1000, max: 5,    name: 'strict' }, // for sensitive ops
};

function buildLimiter(tier, options = {}) {
  const config = TIERS[tier];

  return rateLimit({
    windowMs: config.windowMs,
    max:      config.max,
    standardHeaders: true,   // Return X-RateLimit-* headers
    legacyHeaders:   false,

    // Key by user ID if authenticated, otherwise by IP
    keyGenerator: (req) => {
      const userId = req.headers['x-user-id'];
      return userId ? `user:${userId}` : `ip:${req.ip}`;
    },

    handler: (req, res) => {
      const retryAfter = Math.ceil(config.windowMs / 1000);
      res.set('Retry-After', String(retryAfter));
      res.status(429).json({
        success:       false,
        errorCode:     'RATE_LIMIT_EXCEEDED',
        message:       `Too many ${config.name} requests. Please slow down.`,
        retryAfter,
        limit:         config.max,
        windowSeconds: config.windowMs / 1000,
        correlationId: req.tracing?.correlationId || 'none',
      });
    },

    skip: (req) => {
      // Skip rate limiting in test environment
      return process.env.NODE_ENV === 'test';
    },

    ...options,
  });
}

module.exports = {
  authLimiter:   buildLimiter('auth'),
  apiLimiter:    buildLimiter('api'),
  uploadLimiter: buildLimiter('upload'),
  searchLimiter: buildLimiter('search'),
  strictLimiter: buildLimiter('strict'),
  buildLimiter,
};
