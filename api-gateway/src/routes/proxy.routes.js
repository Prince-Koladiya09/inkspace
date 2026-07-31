const proxy = require('express-http-proxy');
const { Router } = require('express');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth.middleware');
const { authLimiter, apiLimiter, uploadLimiter, searchLimiter } = require('../middleware/rateLimiter');
const logger = require('../utils/logger');

const router = Router();

// Service base URLs
const SERVICES = {
  auth:    process.env.AUTH_SERVICE_URL    || 'http://localhost:3001',
  post:    process.env.POST_SERVICE_URL    || 'http://localhost:3002',
  comment: process.env.COMMENT_SERVICE_URL || 'http://localhost:3003',
  media:   process.env.MEDIA_SERVICE_URL   || 'http://localhost:3004',
  search:  process.env.SEARCH_SERVICE_URL  || 'http://localhost:3005',
};

// Proxy factory with error handling
function makeProxy(serviceUrl, options = {}) {
  return proxy(serviceUrl, {
    proxyReqPathResolver: (req) => req.originalUrl,
    proxyErrorHandler: (err, res, next) => {
      logger.error('Proxy error', { service: serviceUrl, error: err.message });
      if (err.code === 'ECONNREFUSED') {
        return res.status(503).json({ success: false, message: 'Service temporarily unavailable' });
      }
      next(err);
    },
    ...options,
  });
}

// ─── AUTH SERVICE  ─────────────────────────────────────────────────────────
// Public auth routes
router.post('/api/auth/register', authLimiter, makeProxy(SERVICES.auth));
router.post('/api/auth/login',    authLimiter, makeProxy(SERVICES.auth));
router.post('/api/auth/refresh',  authLimiter, makeProxy(SERVICES.auth));
router.post('/api/auth/logout',               makeProxy(SERVICES.auth));

// Protected auth routes
router.get ('/api/auth/me',              authenticate, makeProxy(SERVICES.auth));
router.post('/api/auth/logout-all',      authenticate, makeProxy(SERVICES.auth));
router.patch('/api/auth/change-password',authenticate, makeProxy(SERVICES.auth));

// User profile routes
router.get  ('/api/users/:username/profile', apiLimiter, makeProxy(SERVICES.auth));
router.patch('/api/users/me',                authenticate, makeProxy(SERVICES.auth));
router.get  ('/api/users',                   authenticate, requireRole('admin'), makeProxy(SERVICES.auth));

// ─── POST SERVICE  ─────────────────────────────────────────────────────────
// Public post routes
router.get('/api/posts',        apiLimiter, optionalAuth, makeProxy(SERVICES.post));
router.get('/api/posts/my',     authenticate, makeProxy(SERVICES.post));
router.get('/api/posts/:slug',  apiLimiter, optionalAuth, makeProxy(SERVICES.post));

// Protected post routes
router.post  ('/api/posts',             authenticate, requireRole('admin', 'editor', 'contributor'), makeProxy(SERVICES.post));
router.patch ('/api/posts/:id',         authenticate, makeProxy(SERVICES.post));
router.delete('/api/posts/:id',         authenticate, makeProxy(SERVICES.post));
router.patch ('/api/posts/:id/publish', authenticate, makeProxy(SERVICES.post));

// Tag routes (public)
router.get('/api/tags',              apiLimiter, makeProxy(SERVICES.post));
router.get('/api/tags/:tag/posts',   apiLimiter, makeProxy(SERVICES.post));

// ─── COMMENT SERVICE  ──────────────────────────────────────────────────────
router.get   ('/api/comments/:postId',  apiLimiter, makeProxy(SERVICES.comment));
router.post  ('/api/comments',          authenticate, makeProxy(SERVICES.comment));
router.patch ('/api/comments/:id',      authenticate, makeProxy(SERVICES.comment));
router.delete('/api/comments/:id',      authenticate, makeProxy(SERVICES.comment));
router.post  ('/api/comments/:id/like', authenticate, makeProxy(SERVICES.comment));

// ─── MEDIA SERVICE  ────────────────────────────────────────────────────────
router.post  ('/api/media/upload',          uploadLimiter, authenticate, makeProxy(SERVICES.media));
router.post  ('/api/media/upload-multiple', uploadLimiter, authenticate, makeProxy(SERVICES.media));
router.get   ('/api/media/presign',         authenticate, makeProxy(SERVICES.media));
router.delete('/api/media',                 authenticate, makeProxy(SERVICES.media));

// ─── SEARCH SERVICE  ───────────────────────────────────────────────────────
router.get   ('/api/search',              searchLimiter, optionalAuth, makeProxy(SERVICES.search));
router.post  ('/api/search/index',        authenticate, requireRole('admin'), makeProxy(SERVICES.search));
router.delete('/api/search/index/:postId',authenticate, requireRole('admin'), makeProxy(SERVICES.search));

// ─── HEALTH CHECK  ─────────────────────────────────────────────────────────
// Aggregate health of all services
router.get('/health/all', async (req, res) => {
  const checks = await Promise.allSettled(
    Object.entries(SERVICES).map(async ([name, url]) => {
      const ctrl = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), 3000);
      try {
        const r = await fetch(`${url}/health`, { signal: ctrl.signal });
        clearTimeout(timeout);
        return { name, status: r.ok ? 'ok' : 'degraded' };
      } catch {
        clearTimeout(timeout);
        return { name, status: 'down' };
      }
    })
  );

  const services = checks.map((c) => (c.status === 'fulfilled' ? c.value : { name: 'unknown', status: 'down' }));
  const allOk    = services.every((s) => s.status === 'ok');

  res.status(allOk ? 200 : 207).json({
    gateway: 'ok',
    services,
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
