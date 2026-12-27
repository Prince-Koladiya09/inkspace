const router = require('express').Router();
const CommentController = require('../controllers/comment.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate, createCommentRules, updateCommentRules } = require('../validators/comment.validator');

router.get('/:postId',      CommentController.getComments);
router.post('/',  authenticate, createCommentRules, validate, CommentController.createComment);
router.patch('/:id', authenticate, updateCommentRules, validate, CommentController.updateComment);
router.delete('/:id', authenticate, CommentController.deleteComment);
router.post('/:id/like', authenticate, CommentController.likeComment);

router.get('/moderation/recent', authenticate, async (req, res, next) => {
  if (req.user.role !== 'admin') return res.sendStatus(403);
  try {
    const { rows } = await require('../config/db').query(
      'SELECT id, author_username, body FROM comments WHERE NOT is_deleted ORDER BY created_at DESC LIMIT 50'
    );
    res.json({ comments: rows });
  } catch (err) { next(err); }
});

module.exports = router;
