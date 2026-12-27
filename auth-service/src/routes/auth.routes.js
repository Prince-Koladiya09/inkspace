const router = require('express').Router();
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
router.post('/login',    loginRules,    validate, AuthController.login);
router.post('/refresh',                           AuthController.refresh);
router.post('/logout',                            AuthController.logout);

// Protected
router.get('/me',                authenticate, AuthController.me);
router.post('/logout-all',       authenticate, AuthController.logoutAll);
router.patch('/change-password', authenticate, changePasswordRules, validate, AuthController.changePassword);

module.exports = router;
