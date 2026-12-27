const router = require('express').Router();
const PostController = require('../controllers/post.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validate, createPostRules, updatePostRules } = require('../validators/post.validator');

// Public
router.get('/',          PostController.listPosts);
router.get('/id/:id', authenticate, PostController.editablePost);
router.get('/my',        authenticate, PostController.myPosts);
router.get('/:slug',     PostController.getPostBySlug);

// Protected — writers, editors, admins can create
router.post('/', authenticate, authorize('admin','editor','contributor'), createPostRules, validate, PostController.createPost);

// Author or admin can update/delete
router.patch('/:id',         authenticate, updatePostRules, validate, PostController.updatePost);
router.delete('/:id',        authenticate, PostController.deletePost);
router.patch('/:id/publish', authenticate, PostController.publishPost);

// Internal — called by Comment Service
router.post('/internal/comment-count', PostController.incrementCommentCount);

module.exports = router;
