const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer '))
      return res.status(401).json({ success: false, message: 'Access token required' });

    const payload = jwt.verify(authHeader.split(' ')[1], process.env.JWT_ACCESS_SECRET, { issuer: 'inkspace-auth' });
    req.user = payload;
    next();
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token';
    return res.status(401).json({ success: false, message: msg });
  }
}

function authorize(...roles) 
{
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Auth required' });
    if (!roles.includes(req.user.role))
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    next();
  };
}

module.exports = { authenticate, authorize };
