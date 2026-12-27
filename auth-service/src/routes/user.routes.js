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

router.patch('/:id/role', authenticate, authorize('admin'), async (req, res, next) => {
  if (!['reader','editor','contributor'].includes(req.body.role)) return res.sendStatus(400);
  try {
    const result = await require('../config/db').query(
      "UPDATE users SET role=$1 WHERE id=$2 AND role <> 'admin' RETURNING id",
      [req.body.role, req.params.id]
    );
    res.sendStatus(result.rowCount ? 204 : 404);
  } catch (err) { next(err); }
});

module.exports = router;
