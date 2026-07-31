const CircuitBreaker = require('opossum');
const logger = require('../utils/logger');

// Circuit breaker options per service
const DEFAULT_OPTIONS = {
  timeout:              5000,   // 5s — if request takes longer, trigger failure
  errorThresholdPercentage: 50, // open circuit if 50% of requests fail
  resetTimeout:        10000,   // after 10s in Open state, try Half-Open
  volumeThreshold:         5,   // min 5 requests before calculating error %
  rollingCountTimeout:  10000,  // rolling window for stats
  rollingCountBuckets:     10,
};

// Store all breakers so we can expose metrics
const breakers = new Map();

function createBreaker(name, asyncFn, options = {}) {
  const breaker = new CircuitBreaker(asyncFn, { ...DEFAULT_OPTIONS, ...options });

  // ── Event listeners ───────────────────────────────────────────
  breaker.on('open', () => {
    logger.warn(`Circuit breaker OPEN — ${name} is unavailable`, {
      service: 'api-gateway', circuit: name, state: 'OPEN',
    });
  });

  breaker.on('halfOpen', () => {
    logger.info(`Circuit breaker HALF-OPEN — testing ${name}`, {
      service: 'api-gateway', circuit: name, state: 'HALF_OPEN',
    });
  });

  breaker.on('close', () => {
    logger.info(`Circuit breaker CLOSED — ${name} is healthy again`, {
      service: 'api-gateway', circuit: name, state: 'CLOSED',
    });
  });

  breaker.on('fallback', (result) => {
    logger.warn(`Circuit breaker fallback triggered for ${name}`, {
      service: 'api-gateway', circuit: name,
    });
  });

  breaker.on('reject', () => {
    logger.warn(`Circuit breaker rejected request to ${name} (circuit OPEN)`, {
      service: 'api-gateway', circuit: name,
    });
  });

  breaker.on('timeout', () => {
    logger.warn(`Circuit breaker timeout — ${name} took too long`, {
      service: 'api-gateway', circuit: name,
    });
  });

  breakers.set(name, breaker);
  return breaker;
}

// ── Fallback response builders ─────────────────────────────────
function serviceFallback(serviceName) {
  return () => ({
    success:  false,
    message:  `${serviceName} is temporarily unavailable. Please try again in a moment.`,
    fallback: true,
    circuit:  'open',
  });
}

// ── Metrics collector ──────────────────────────────────────────
function getMetrics() {
  const metrics = {};
  for (const [name, breaker] of breakers) {
    const stats = breaker.stats;
    metrics[name] = {
      state:          breaker.opened ? 'OPEN' : breaker.halfOpen ? 'HALF_OPEN' : 'CLOSED',
      requests:       stats.fires      || 0,
      successes:      stats.successes  || 0,
      failures:       stats.failures   || 0,
      fallbacks:      stats.fallbacks  || 0,
      rejects:        stats.rejects    || 0,
      timeouts:       stats.timeouts   || 0,
      successRate:    stats.fires > 0
        ? `${((stats.successes / stats.fires) * 100).toFixed(1)}%`
        : 'N/A',
    };
  }
  return metrics;
}

module.exports = { createBreaker, serviceFallback, getMetrics, breakers };
