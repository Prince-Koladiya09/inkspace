const { v4: uuidv4 } = require('uuid');

// Header names used throughout the system
const TRACE_HEADERS = {
  CORRELATION_ID: 'x-correlation-id',
  REQUEST_ID:     'x-request-id',
  SPAN_ID:        'x-span-id',
  TRACE_START:    'x-trace-start',
  PARENT_SERVICE: 'x-parent-service',
};

// In-memory trace store for the trace viewer (last 200 traces)
const traceStore = [];
const MAX_TRACES = 200;

function addTrace(trace) {
  traceStore.unshift(trace);
  if (traceStore.length > MAX_TRACES) traceStore.pop();
}

function getTraces(limit = 50) {
  return traceStore.slice(0, limit);
}

function getTraceById(correlationId) {
  return traceStore.filter(t => t.correlationId === correlationId);
}

// ── Middleware: inject correlation ID on every incoming request ─
function tracingMiddleware(req, res, next) {
  // Use existing correlation ID if forwarded from another service
  // otherwise generate a new one
  const correlationId = req.headers[TRACE_HEADERS.CORRELATION_ID] || uuidv4();
  const requestId     = uuidv4();
  const spanId        = uuidv4().split('-')[0]; // short span ID
  const traceStart    = Date.now();

  // Attach to request object for use in route handlers and logs
  req.tracing = {
    correlationId,
    requestId,
    spanId,
    traceStart,
    service: 'api-gateway',
  };

  // Set response headers so client can reference the trace
  res.setHeader(TRACE_HEADERS.CORRELATION_ID, correlationId);
  res.setHeader(TRACE_HEADERS.REQUEST_ID,     requestId);
  res.setHeader(TRACE_HEADERS.SPAN_ID,        spanId);

  // Propagate trace headers to downstream services
  req.headers[TRACE_HEADERS.CORRELATION_ID] = correlationId;
  req.headers[TRACE_HEADERS.REQUEST_ID]     = requestId;
  req.headers[TRACE_HEADERS.SPAN_ID]        = spanId;
  req.headers[TRACE_HEADERS.TRACE_START]    = String(traceStart);
  req.headers[TRACE_HEADERS.PARENT_SERVICE] = 'api-gateway';

  // Capture trace on response finish
  res.on('finish', () => {
    const duration = Date.now() - traceStart;

    const trace = {
      correlationId,
      requestId,
      spanId,
      method:     req.method,
      path:       req.originalUrl,
      status:     res.statusCode,
      duration,
      userId:     req.headers['x-user-id'] || 'anonymous',
      userRole:   req.headers['x-user-role'] || 'none',
      service:    'api-gateway',
      timestamp:  new Date().toISOString(),
      ip:         req.ip,
      userAgent:  req.headers['user-agent'] || '',
    };

    addTrace(trace);
  });

  next();
}

// ── Middleware for individual microservices ─────────────────────
// Each service adds its own span to the trace
function serviceTracingMiddleware(serviceName) {
  return (req, res, next) => {
    const correlationId = req.headers[TRACE_HEADERS.CORRELATION_ID] || uuidv4();
    const spanId        = uuidv4().split('-')[0];
    const traceStart    = parseInt(req.headers[TRACE_HEADERS.TRACE_START]) || Date.now();

    req.tracing = {
      correlationId,
      spanId,
      traceStart,
      service: serviceName,
    };

    // Forward correlation ID in response
    res.setHeader(TRACE_HEADERS.CORRELATION_ID, correlationId);
    res.setHeader('x-service-name', serviceName);

    next();
  };
}

module.exports = {
  tracingMiddleware,
  serviceTracingMiddleware,
  getTraces,
  getTraceById,
  TRACE_HEADERS,
};
