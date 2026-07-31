const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

// Verifies the Bearer token and attaches decoded payload as x-user-* headers
// so downstream services can trust the user context without re-verifying
function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Access token required' });
    }

    const token   = authHeader.split(' ')[1];
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { issuer: 'inkspace-auth' });

    // Forward user context to downstream services via headers
    req.headers['x-user-id']       = payload.sub;
    req.headers['x-user-email']    = payload.email;
    req.headers['x-user-role']     = payload.role;
    req.headers['x-user-username'] = payload.username || '';

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Access token expired' });
    }
    logger.warn('Invalid token attempt', { ip: req.ip });
    return res.status(401).json({ success: false, message: 'Invalid access token' });
  }
}

// Optional auth — attaches user if token present, continues either way
function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();

  try {
    const payload = jwt.verify(authHeader.split(' ')[1], process.env.JWT_ACCESS_SECRET, { issuer: 'inkspace-auth' });
    req.headers['x-user-id']       = payload.sub;
    req.headers['x-user-email']    = payload.email;
    req.headers['x-user-role']     = payload.role;
    req.headers['x-user-username'] = payload.username || '';
  } catch (_) {
    // silently ignore invalid tokens on optional routes
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.headers['x-user-role'];
    if (!role) return res.status(401).json({ success: false, message: 'Authentication required' });
    if (!roles.includes(role)) return res.status(403).json({ success: false, message: 'Forbidden' });
    next();
  };
}

module.exports = { authenticate, optionalAuth, requireRole };
