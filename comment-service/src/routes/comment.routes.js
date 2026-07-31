const router = require('express').Router();
const CommentController = require('../controllers/comment.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, createCommentRules, updateCommentRules } = require('../validators/comment.validator');

router.get('/:postId',      CommentController.getComments);
router.post('/',  authenticate, createCommentRules, validate, CommentController.createComment);
router.patch('/:id', authenticate, updateCommentRules, validate, CommentController.updateComment);
router.delete('/:id', authenticate, CommentController.deleteComment);
router.post('/:id/like', authenticate, CommentController.likeComment);

module.exports = router;
