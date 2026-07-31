const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
  logger.error('Unhandled error', { message: err.message, path: req.path });

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }
  if (err.code === 11000) return res.status(409).json({ success: false, message: 'Duplicate key error' });
  if (err.name === 'CastError') return res.status(400).json({ success: false, message: 'Invalid ID format' });

  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: process.env.NODE_ENV === 'production' && status === 500 ? 'Internal server error' : err.message,
  });
}

module.exports = { errorHandler };
