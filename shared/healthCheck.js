module.exports = function createUtility(logger, localRequire) {
/**
 * Comprehensive health check module
 * Used by all 5 microservices
 * Provides /health (detailed), /live (liveness), /ready (readiness)
 */

const os = require('os');

// Registry of health check functions
const checks = new Map();

function registerCheck(name, checkFn) {
  checks.set(name, checkFn);
}

async function runChecks() {
  const results = {};
  let allHealthy = true;

  await Promise.all(
    Array.from(checks.entries()).map(async ([name, fn]) => {
      const start = Date.now();
      try {
        const result = await Promise.race([
          fn(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Health check timeout')), 3000)
          ),
        ]);
        results[name] = {
          status:  'ok',
          latency: `${Date.now() - start}ms`,
          ...result,
        };
      } catch (err) {
        allHealthy = false;
        results[name] = {
          status:  'error',
          latency: `${Date.now() - start}ms`,
          error:   err.message,
        };
      }
    })
  );

  return { allHealthy, results };
}

function systemInfo() {
  const mem = process.memoryUsage();
  return {
    uptime:      `${Math.floor(process.uptime())}s`,
    memory: {
      rss:        `${Math.round(mem.rss / 1024 / 1024)}MB`,
      heapUsed:   `${Math.round(mem.heapUsed / 1024 / 1024)}MB`,
      heapTotal:  `${Math.round(mem.heapTotal / 1024 / 1024)}MB`,
    },
    cpu:         `${os.loadavg()[0].toFixed(2)} (1m avg)`,
    node:        process.version,
    pid:         process.pid,
    platform:    process.platform,
  };
}

/**
 * Mount health routes on an Express app
 * Usage: mountHealthRoutes(app, 'auth-service', { db: pgCheckFn })
 */
function mountHealthRoutes(app, serviceName, checkFunctions = {}) {
  // Register all provided checks
  Object.entries(checkFunctions).forEach(([name, fn]) => {
    registerCheck(name, fn);
  });

  // GET /health — full detailed status
  app.get('/health', async (req, res) => {
    const { allHealthy, results } = await runChecks();
    const status = allHealthy ? 'ok' : 'degraded';

    res.status(allHealthy ? 200 : 503).json({
      service:   serviceName,
      status,
      timestamp: new Date().toISOString(),
      version:   process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      system:    systemInfo(),
      checks:    results,
    });
  });

  // GET /live — liveness probe (Kubernetes)
  // Returns 200 as long as process is running — no dependency checks
  app.get('/live', (req, res) => {
    res.json({
      service: serviceName,
      status:  'alive',
      pid:     process.pid,
      uptime:  `${Math.floor(process.uptime())}s`,
      timestamp: new Date().toISOString(),
    });
  });

  // GET /ready — readiness probe (Kubernetes)
  // Returns 200 only when ALL dependencies are healthy
  // Use this to stop traffic during startup or recovery
  app.get('/ready', async (req, res) => {
    const { allHealthy, results } = await runChecks();

    if (!allHealthy) {
      return res.status(503).json({
        service:   serviceName,
        ready:     false,
        timestamp: new Date().toISOString(),
        checks:    results,
      });
    }

    res.json({
      service:   serviceName,
      ready:     true,
      timestamp: new Date().toISOString(),
      checks:    results,
    });
  });
}

// ── Pre-built check functions ───────────────────────────────────

async function postgresCheck(pool) {
  const result = await pool.query('SELECT 1 AS ok');
  return {
    type:      'postgresql',
    connected: true,
    response:  result.rows[0].ok === 1 ? 'ok' : 'unexpected',
  };
}

async function mongoCheck(mongoose) {
  const state = mongoose.connection.readyState;
  const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  if (state !== 1) throw new Error(`MongoDB state: ${states[state]}`);
  return { type: 'mongodb', connected: true, state: states[state] };
}

async function elasticsearchCheck(client) {
  const result = await client.ping();
  return { type: 'elasticsearch', connected: true };
}

async function rabbitmqCheck(channelRef) {
  if (!channelRef || !channelRef.current) throw new Error('RabbitMQ channel not initialized');
  return { type: 'rabbitmq', connected: true };
}

async function s3Check(s3Client, bucket) {
  const { HeadBucketCommand } = localRequire('@aws-sdk/client-s3');
  await s3Client.send(new HeadBucketCommand({ Bucket: bucket }));
  return { type: 's3', connected: true, bucket };
}

return  {
  mountHealthRoutes,
  registerCheck,
  runChecks,
  systemInfo,
  checks: { postgresCheck, mongoCheck, elasticsearchCheck, rabbitmqCheck, s3Check },
};

};
