const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const proxy   = require('express-http-proxy');

const logger               = require('./utils/logger');
const { requestLogger }    = require('./utils/logger');
const { tracingMiddleware } = require('./tracing/tracing');
const { versioningMiddleware } = require('./middleware/versioning');
const { authLimiter, loginLimiter, apiLimiter, uploadLimiter, searchLimiter } = require('./middleware/rateLimiter');
const { authenticate, optionalAuth, requireRole } = require('./middleware/auth.middleware');
const { mountHealthRoutes, checks } = require('./utils/healthCheck');
const { errorHandler }     = require('./utils/errors');
const { getTraces, getTraceById } = require('./tracing/tracing');
const { getMetrics, createBreaker }        = require('./config/circuitBreaker');

const app = express();

// ── Security headers ────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// ── CORS ────────────────────────────────────────────────────────
app.use(cors({
  origin: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept-Version', 'X-Correlation-ID'],
  exposedHeaders: ['X-Correlation-ID', 'X-Request-ID', 'X-API-Version', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],
}));


// ── Distributed tracing — must be first ────────────────────────
app.use(tracingMiddleware);

// ── API versioning ──────────────────────────────────────────────
app.use(versioningMiddleware);

// ── Structured request logging ──────────────────────────────────
app.use(requestLogger('api-gateway'));

// ── Service URLs ────────────────────────────────────────────────
const SERVICES = {
  auth:    process.env.AUTH_SERVICE_URL    || 'http://localhost:3001',
  post:    process.env.POST_SERVICE_URL    || 'http://localhost:3002',
  comment: process.env.COMMENT_SERVICE_URL || 'http://localhost:3003',
  media:   process.env.MEDIA_SERVICE_URL   || 'http://localhost:3004',
  search:  process.env.SEARCH_SERVICE_URL  || 'http://localhost:3005',
};

// ── Proxy factory ───────────────────────────────────────────────
const proxies = new Map();
function makeProxy(serviceUrl) {
  if (proxies.has(serviceUrl)) return proxies.get(serviceUrl);
  const forward = proxy(serviceUrl, {
    timeout: 15000,
    proxyReqPathResolver: (req) => req.url,
    parseReqBody: false,

    // Forward tracing headers to downstream service
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers['x-correlation-id'] = srcReq.tracing?.correlationId || '';
      proxyReqOpts.headers['x-request-id']     = srcReq.tracing?.requestId     || '';
      proxyReqOpts.headers['x-trace-start']    = String(srcReq.tracing?.traceStart || Date.now());
      proxyReqOpts.headers['x-parent-service'] = 'api-gateway';
      return proxyReqOpts;
    },

    proxyErrorHandler: (err, res, next) => next(err),
  });
  const breaker = createBreaker(serviceUrl, (req, res) => new Promise((resolve, reject) => {
    res.once('finish', () => res.statusCode >= 500 ? reject(new Error('Upstream failure')) : resolve());
    res.once('close', resolve);
    forward(req, res, reject);
  }), { timeout: 20000 });
  const handle = (req, res) => breaker.fire(req, res).catch(error => {
    if (res.headersSent) return;
    logger.warn('Proxy unavailable', { serviceUrl, code: error.code });
    res.status(error.code === 'ETIMEDOUT' ? 504 : 503).json({ message: 'Service unavailable' });
  });
  proxies.set(serviceUrl, handle);
  return handle;
}

// ── Health & observability routes (before rate limiting) ────────
mountHealthRoutes(app, 'api-gateway');
require('./middleware/metrics')(app);

// Aggregate health of ALL downstream services
app.get('/health/all', async (req, res) => {
  const services = await Promise.allSettled(
    Object.entries(SERVICES).map(async ([name, url]) => {
      const ctrl    = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), 3000);
      try {
        const r = await fetch(`${url}/health`, { signal: ctrl.signal });
        clearTimeout(timeout);
        const body = await r.json().catch(() => ({}));
        return { name, status: r.ok ? 'ok' : 'degraded', ...body.checks && { checks: body.checks } };
      } catch {
        clearTimeout(timeout);
        return { name, status: 'down' };
      }
    })
  );

  const results  = services.map(s => s.status === 'fulfilled' ? s.value : { name: 'unknown', status: 'down' });
  const allOk    = results.every(s => s.status === 'ok');

  res.status(allOk ? 200 : 207).json({
    gateway:   'ok',
    services:  results,
    timestamp: new Date().toISOString(),
  });
});

// Circuit breaker metrics dashboard
app.get('/metrics/circuits', (req, res) => {
  res.json({
    success:   true,
    timestamp: new Date().toISOString(),
    circuits:  getMetrics(),
  });
});

// Distributed trace viewer
app.get('/traces', (req, res) => {
  const limit = Math.min(100, parseInt(req.query.limit) || 50);
  res.json({ success: true, data: { traces: getTraces(limit), count: limit } });
});

app.get('/traces/:correlationId', (req, res) => {
  const traces = getTraceById(req.params.correlationId);
  res.json({ success: true, data: { traces } });
});

// ── Block internal routes ───────────────────────────────────────
app.use('/api/*/internal/*', (req, res) => {
  res.status(403).json({ success: false, errorCode: 'FORBIDDEN', message: 'Forbidden' });
});

// ── AUTH SERVICE routes ─────────────────────────────────────────
app.post('/api/auth/account/:action', authLimiter, makeProxy(SERVICES.auth));
app.post('/api/auth/register',        authLimiter, makeProxy(SERVICES.auth));
app.post('/api/auth/login',           loginLimiter, makeProxy(SERVICES.auth));
app.post('/api/auth/refresh',         authLimiter, makeProxy(SERVICES.auth));
app.post('/api/auth/logout',                       makeProxy(SERVICES.auth));
app.get ('/api/auth/me',              authenticate, makeProxy(SERVICES.auth));
app.post('/api/auth/logout-all',      authenticate, makeProxy(SERVICES.auth));
app.patch('/api/auth/change-password',authenticate, authLimiter, makeProxy(SERVICES.auth));

// User routes
app.get  ('/api/users/:username/profile', apiLimiter, makeProxy(SERVICES.auth));
app.get('/api/comments/moderation/recent', authenticate, requireRole('admin'), makeProxy(SERVICES.comment));
app.patch('/api/users/:id/role', authenticate, requireRole('admin'), makeProxy(SERVICES.auth));
app.patch('/api/users/me',                authenticate, makeProxy(SERVICES.auth));
app.get  ('/api/users',                   authenticate, requireRole('admin'), makeProxy(SERVICES.auth));

// ── POST SERVICE routes ─────────────────────────────────────────
app.get   ('/api/posts',             apiLimiter, optionalAuth, makeProxy(SERVICES.post));
app.all('/api/library/*', authenticate, makeProxy(SERVICES.post));
app.get('/api/posts/id/:id', authenticate, makeProxy(SERVICES.post));
app.get   ('/api/posts/my',          authenticate, makeProxy(SERVICES.post));
app.get   ('/api/posts/:slug',       apiLimiter, optionalAuth, makeProxy(SERVICES.post));
app.post  ('/api/posts',             authenticate, requireRole('admin','editor','contributor'), makeProxy(SERVICES.post));
app.patch ('/api/posts/:id',         authenticate, makeProxy(SERVICES.post));
app.delete('/api/posts/:id',         authenticate, makeProxy(SERVICES.post));
app.patch ('/api/posts/:id/publish', authenticate, makeProxy(SERVICES.post));

// Tag routes
app.get('/api/tags', apiLimiter, require('./config/redis').tags, makeProxy(SERVICES.post));
app.get('/api/tags/:tag/posts', apiLimiter, makeProxy(SERVICES.post));

// ── COMMENT SERVICE routes ──────────────────────────────────────
app.get   ('/api/comments/:postId',    apiLimiter, makeProxy(SERVICES.comment));
app.post  ('/api/comments',            authenticate, makeProxy(SERVICES.comment));
app.patch ('/api/comments/:id',        authenticate, makeProxy(SERVICES.comment));
app.delete('/api/comments/:id',        authenticate, makeProxy(SERVICES.comment));
app.post  ('/api/comments/:id/like',   authenticate, makeProxy(SERVICES.comment));

// ── MEDIA SERVICE routes ────────────────────────────────────────
app.post  ('/api/media/upload',          uploadLimiter, authenticate, makeProxy(SERVICES.media));
app.post  ('/api/media/upload-multiple', uploadLimiter, authenticate, makeProxy(SERVICES.media));
app.get   ('/api/media/presign',         authenticate, makeProxy(SERVICES.media));
app.delete('/api/media',                 authenticate, makeProxy(SERVICES.media));

// ── SEARCH SERVICE routes ───────────────────────────────────────
app.get   ('/api/search',               searchLimiter, optionalAuth, makeProxy(SERVICES.search));
app.post  ('/api/search/index',         authenticate, requireRole('admin'), makeProxy(SERVICES.search));
app.delete('/api/search/index/:postId', authenticate, requireRole('admin'), makeProxy(SERVICES.search));

// ── 404 ─────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success:   false,
    errorCode: 'NOT_FOUND',
    message:   `Cannot ${req.method} ${req.path}`,
  });
});

// ── Global error handler ─────────────────────────────────────────
app.use(errorHandler('api-gateway'));

module.exports = app;
