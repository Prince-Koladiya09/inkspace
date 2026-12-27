const rateLimit = require('express-rate-limit');

const { RedisStore } = require('rate-limit-redis');
const { client } = require('../config/redis');

// ── Rate limit tiers ────────────────────────────────────────────
const TIERS = {
  login:  { windowMs: 15 * 60 * 1000, max: 20, name: 'login' },
  auth:   { windowMs: 15 * 60 * 1000, max: 20,  name: 'auth' },
  api:    { windowMs: 15 * 60 * 1000, max: 200,  name: 'api' },
  upload: { windowMs: 60 * 60 * 1000, max: 50,   name: 'upload' },
  search: { windowMs:      60 * 1000, max: 60,   name: 'search' },
  strict: { windowMs: 15 * 60 * 1000, max: 5,    name: 'strict' }, // for sensitive ops
};

function buildLimiter(tier, options = {}) {
  const config = TIERS[tier];

  return rateLimit({
    store: client ? new RedisStore({
      prefix: 'inkspace:limit:' + tier + ':',
      sendCommand: (...args) => client.call(...args)
    }) : undefined,
    windowMs: config.windowMs,
    max:      config.max,
    standardHeaders: true,   // Return X-RateLimit-* headers
    legacyHeaders:   false,

    handler: (req, res) => {
      const reset = req.rateLimit.resetTime?.getTime() ?? Date.now() + config.windowMs;
      const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
      res.set('Retry-After', String(retryAfter));
      res.status(429).json({
        success:       false,
        errorCode:     'RATE_LIMIT_EXCEEDED',
        message:       `Too many ${config.name} requests. Try again in ${retryAfter} seconds.`,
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
  loginLimiter: buildLimiter('login', { skipSuccessfulRequests: true }),
  authLimiter: buildLimiter('auth', {
    keyGenerator: req => req.ip + ':' + req.route.path
  }),
  apiLimiter:    buildLimiter('api'),
  uploadLimiter: buildLimiter('upload'),
  searchLimiter: buildLimiter('search'),
  strictLimiter: buildLimiter('strict'),
  buildLimiter,
};
