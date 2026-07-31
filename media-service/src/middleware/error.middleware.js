const logger = require('../utils/logger');
function errorHandler(err, req, res, next) {
  logger.error('Media service error:', { message: err.message });
  if (err.message && err.message.includes('Unsupported file type')) return res.status(400).json({ success: false, message: err.message });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ success: false, message: 'File too large. Max 5MB allowed.' });
  if (err.code === 'LIMIT_FILE_COUNT') return res.status(400).json({ success: false, message: 'Too many files. Max 5 allowed.' });
  res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Internal server error' });
}
module.exports = { errorHandler };
