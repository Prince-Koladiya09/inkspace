const router = require('express').Router();
const SearchController = require('../controllers/search.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Public search
router.get('/', SearchController.search);

// Admin: manually re-index or remove
router.post('/index',        authenticate, authorize('admin'), SearchController.manualIndex);
router.delete('/index/:postId', authenticate, authorize('admin'), SearchController.removeIndex);

module.exports = router;
