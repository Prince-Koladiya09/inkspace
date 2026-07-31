const { body, validationResult } = require('express-validator');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array().map(e => ({ field: e.path, message: e.msg })) });
  next();
}

const createCommentRules = [
  body('postId').notEmpty().withMessage('postId required'),
  body('body').trim().isLength({ min: 1, max: 2000 }).withMessage('Comment must be 1-2000 characters'),
  body('parentId').optional().isUUID(),
];

const updateCommentRules = [
  body('body').trim().isLength({ min: 1, max: 2000 }).withMessage('Comment must be 1-2000 characters'),
];

module.exports = { validate, createCommentRules, updateCommentRules };
