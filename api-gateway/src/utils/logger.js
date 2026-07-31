const { createLogger, format, transports } = require('winston');

const SERVICE_NAME = process.env.SERVICE_NAME || 'inkspace-service';
const LOG_LEVEL    = process.env.LOG_LEVEL    || (process.env.NODE_ENV === 'production' ? 'info' : 'debug');

// ── Custom format: add correlation ID if present ───────────────
const correlationFormat = format((info) => {
  // Will be set by tracing middleware via AsyncLocalStorage in advanced setups
  // For now, passed explicitly in log calls
  return info;
})();

const logger = createLogger({
  level: LOG_LEVEL,
  defaultMeta: { service: SERVICE_NAME },
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    format.errors({ stack: true }),
    correlationFormat,
    format.json()
  ),
  transports: [
    new transports.Console({
      format: process.env.NODE_ENV !== 'production'
        ? format.combine(
            format.colorize(),
            format.printf(({ timestamp, level, message, service, correlationId, ...rest }) => {
              const cid = correlationId ? ` [${correlationId.slice(0, 8)}]` : '';
              const extra = Object.keys(rest).length
                ? ` ${JSON.stringify(rest)}`
                : '';
              return `${timestamp} ${level} [${service}]${cid}: ${message}${extra}`;
            })
          )
        : format.json(),
    }),
  ],
});

// ── Request logger middleware ──────────────────────────────────
function requestLogger(serviceName) {
  return (req, res, next) => {
    const start = Date.now();

    res.on('finish', () => {
      const duration  = Date.now() - start;
      const correlationId = req.tracing?.correlationId
        || req.headers['x-correlation-id']
        || 'none';

      const level = res.statusCode >= 500 ? 'error'
                  : res.statusCode >= 400 ? 'warn'
                  : 'info';

      logger[level]('Request', {
        service:       serviceName,
        correlationId,
        method:        req.method,
        path:          req.originalUrl,
        status:        res.statusCode,
        duration:      `${duration}ms`,
        userId:        req.headers['x-user-id'] || req.user?.sub || 'anonymous',
        userRole:      req.headers['x-user-role'] || 'none',
        ip:            req.ip,
        userAgent:     req.headers['user-agent'] || '',
        contentLength: res.get('content-length') || 0,
      });
    });

    next();
  };
}

module.exports = logger;
module.exports.requestLogger = requestLogger;
