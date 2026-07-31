const router = require('express').Router();
const UserController = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validate, updateProfileRules } = require('../validators/auth.validator');

// Internal — called by API Gateway / other services
router.get('/internal/:id', UserController.verifyUser);

// Public
router.get('/:username/profile', UserController.getProfile);

// Protected
router.patch('/me', authenticate, updateProfileRules, validate, UserController.updateProfile);

// Admin only
router.get('/', authenticate, authorize('admin'), UserController.listUsers);

module.exports = router;
