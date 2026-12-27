const CommentModel = require('../models/comment.model');
const logger = require('../utils/logger');

// GET /api/comments/:postId
async function getComments(req, res, next) {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 20);
    const { comments, total } = await CommentModel.getCommentsByPost(req.params.postId, page, limit);

    // Attach replies to each top-level comment
    const replies = await CommentModel.getReplies(comments.map(c => c.id));
    const groups = Object.groupBy(replies, r => r.parent_id);
    const withReplies = comments.map(c => ({ ...c, replies: groups[c.id] || [] }));

    res.json({
      success: true,
      data: {
        comments: withReplies,
        pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/comments
async function createComment(req, res, next) {
  try {
    const { postId, parentId, body } = req.body;

    // Validate parent comment belongs to same post
    if (parentId) {
      const parent = await CommentModel.findById(parentId);
      if (!parent || parent.is_deleted || parent.parent_id || parent.post_id !== postId) {
        return res.status(400).json({ success: false, message: 'Invalid parent comment' });
      }
    }

    const comment = await CommentModel.createComment({
      postId,
      parentId,
      body,
      authorId:       req.user.sub,
      authorUsername: req.user.username,
      authorName:     req.user.fullName,
      authorAvatar:   req.user.avatarUrl,
    });


    logger.info('Comment created', { commentId: comment.id, postId });
    res.status(201).json({ success: true, data: { comment } });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/comments/:id
async function updateComment(req, res, next) {
  try {
    const comment = await CommentModel.findById(req.params.id);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    if (comment.author_id !== req.user.sub) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const updated = await CommentModel.updateComment(req.params.id, req.body.body);
    res.json({ success: true, data: { comment: updated } });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/comments/:id
async function deleteComment(req, res, next) {
  try {
    const comment = await CommentModel.findById(req.params.id);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    const isAuthor = comment.author_id === req.user.sub;
    const isAdmin  = ['admin', 'editor'].includes(req.user.role);
    if (!isAuthor && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    await CommentModel.softDeleteComment(req.params.id);

    res.json({ success: true, message: 'Comment deleted' });
  } catch (err) {
    next(err);
  }
}

// POST /api/comments/:id/like
async function likeComment(req, res, next) {
  try {
    const comment = await CommentModel.findById(req.params.id);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    const result = await CommentModel.likeComment(req.params.id, req.user.sub);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { getComments, createComment, updateComment, deleteComment, likeComment };
