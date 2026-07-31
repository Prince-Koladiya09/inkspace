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
    return res.status(401).json({ success: false, message: err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token' });
  }
}

module.exports = { authenticate };
