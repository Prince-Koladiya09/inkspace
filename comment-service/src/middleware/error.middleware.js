const logger = require('../utils/logger');
function errorHandler(err, req, res, next) {
  logger.error('Error:', { message: err.message, path: req.path });
  if (err.code === '23505') return res.status(409).json({ success: false, message: 'Duplicate entry' });
  res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Internal server error' });
}
module.exports = { errorHandler };
