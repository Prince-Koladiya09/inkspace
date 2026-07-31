const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  try {
    const h = req.headers.authorization;
    if (!h || !h.startsWith('Bearer '))
      return res.status(401).json({ success: false, message: 'Access token required' });
    req.user = jwt.verify(h.split(' ')[1], process.env.JWT_ACCESS_SECRET, { issuer: 'inkspace-auth' });
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token',
    });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Auth required' });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ success: false, message: 'Forbidden' });
    next();
  };
}

module.exports = { authenticate, authorize };
