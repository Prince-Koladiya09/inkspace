const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { createHash } = require('node:crypto');

// loginRules normalizes the address before counting failed attempts for this account.
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  keyGenerator: req => createHash('sha256').update(req.body.email).digest('hex'),
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    const retryAfter = Math.max(1, Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000));
    res.set('Retry-After', String(retryAfter)).status(429).json({
      success: false, errorCode: 'RATE_LIMIT_EXCEEDED', retryAfter,
      message: 'Too many failed sign-ins. Try again in ' + retryAfter + ' seconds.'
    });
  }
});
const AuthController = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');
const {
  validate,
  registerRules,
  loginRules,
  changePasswordRules,
} = require('../validators/auth.validator');

router.use('/account', require('./account'));
// Public
router.post('/register', registerRules, validate, AuthController.register);
router.post('/login',    loginRules, validate, loginLimit, AuthController.login);
router.post('/refresh',                           AuthController.refresh);
router.post('/logout',                            AuthController.logout);

// Protected
router.get('/me',                authenticate, AuthController.me);
router.post('/logout-all',       authenticate, AuthController.logoutAll);
router.patch('/change-password', authenticate, changePasswordRules, validate, AuthController.changePassword);

module.exports = router;
