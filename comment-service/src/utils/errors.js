/**
 * Centralized error handling
 * Defines specific error types with codes and user-friendly messages
 * Used across ALL services
 */

// ── Custom Error Classes ────────────────────────────────────────

class AppError extends Error {
  constructor(message, statusCode, errorCode, details = null) {
    super(message);
    this.name        = this.constructor.name;
    this.statusCode  = statusCode;
    this.errorCode   = errorCode;  // machine-readable code e.g. "USER_NOT_FOUND"
    this.details     = details;    // extra info (field errors etc.)
    this.isOperational = true;     // vs programmer errors
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message, details = null) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, 403, 'FORBIDDEN');
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource already exists') {
    super(message, 409, 'CONFLICT');
  }
}

class ServiceUnavailableError extends AppError {
  constructor(service = 'Service') {
    super(`${service} is temporarily unavailable`, 503, 'SERVICE_UNAVAILABLE');
  }
}

class RateLimitError extends AppError {
  constructor(retryAfter = 60) {
    super('Too many requests. Please slow down.', 429, 'RATE_LIMIT_EXCEEDED', { retryAfter });
  }
}

// ── Error Response Builder ──────────────────────────────────────

function buildErrorResponse(err, includeStack = false) {
  const response = {
    success:   false,
    errorCode: err.errorCode || 'INTERNAL_ERROR',
    message:   err.message   || 'An unexpected error occurred',
    timestamp: new Date().toISOString(),
  };

  if (err.details) response.details = err.details;
  if (includeStack && err.stack) response.stack = err.stack;

  return response;
}

// ── Global Error Handler Middleware ────────────────────────────
// Add as the last middleware in your Express app

function errorHandler(serviceName) {
  return (err, req, res, next) => {
    const logger = require('./logger');
    const isDev  = process.env.NODE_ENV !== 'production';

    // Correlation ID from tracing middleware
    const correlationId = req.tracing?.correlationId || req.headers['x-correlation-id'] || 'unknown';

    // ── Map known DB/library errors to AppError ──────────────
    let error = err;

    // PostgreSQL unique violation
    if (err.code === '23505') {
      error = new ConflictError('Resource already exists');
    }
    // PostgreSQL foreign key violation
    else if (err.code === '23503') {
      error = new ValidationError('Referenced resource does not exist');
    }
    // MongoDB duplicate key
    else if (err.code === 11000) {
      error = new ConflictError('Duplicate key error');
    }
    // Mongoose validation
    else if (err.name === 'ValidationError' && err.errors) {
      const details = Object.values(err.errors).map(e => ({
        field: e.path, message: e.message,
      }));
      error = new ValidationError('Validation failed', details);
    }
    // Mongoose cast error (invalid ObjectId)
    else if (err.name === 'CastError') {
      error = new ValidationError(`Invalid ${err.path}: ${err.value}`);
    }
    // JWT errors
    else if (err.name === 'JsonWebTokenError') {
      error = new UnauthorizedError('Invalid token');
    }
    else if (err.name === 'TokenExpiredError') {
      error = new UnauthorizedError('Token expired');
    }
    // Multer file size error
    else if (err.code === 'LIMIT_FILE_SIZE') {
      error = new ValidationError('File too large');
    }

    const statusCode = error.statusCode || 500;
    const isOperational = error.isOperational || false;

    // Log the error with context
    const logData = {
      service:       serviceName,
      correlationId,
      errorCode:     error.errorCode || 'INTERNAL_ERROR',
      statusCode,
      method:        req.method,
      path:          req.originalUrl,
      userId:        req.headers['x-user-id'] || req.user?.sub || 'anonymous',
      isOperational,
    };

    if (statusCode >= 500) {
      logger.error(`[${serviceName}] ${error.message}`, {
        ...logData,
        stack: err.stack,
      });
    } else if (statusCode >= 400) {
      logger.warn(`[${serviceName}] ${error.message}`, logData);
    }

    // Build response — hide internal details in production
    const response = buildErrorResponse(
      statusCode === 500 && !isDev
        ? { ...error, message: 'Internal server error', errorCode: 'INTERNAL_ERROR' }
        : error,
      isDev
    );

    response.correlationId = correlationId;

    res.status(statusCode).json(response);
  };
}

module.exports = {
  AppError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  ServiceUnavailableError,
  RateLimitError,
  errorHandler,
  buildErrorResponse,
};
