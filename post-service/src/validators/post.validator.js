const { body, validationResult } = require('express-validator');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty())
    return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array().map(e => ({ field: e.path, message: e.msg })) });
  next();
}

const createPostRules = [
  body('title').trim().isLength({ min: 3, max: 200 }).withMessage('Title must be 3-200 characters'),
  body('body').trim().isLength({ min: 50 }).withMessage('Body must be at least 50 characters'),
  body('excerpt').optional().trim().isLength({ max: 500 }),
  body('tags').optional().isArray({ max: 10 }).withMessage('Max 10 tags allowed'),
  body('tags.*').optional().isString().isLength({ min: 1, max: 30 }),
  body('scheduledAt').optional({ nullable: true }).isISO8601(),
  body('status').optional().isIn(['draft', 'published']),
  body('coverImageUrl').optional({ nullable: true }).isURL({ require_tld: false, protocols: ['http','https'], require_protocol: true }),
];

const updatePostRules = [
  body('title').optional().trim().isLength({ min: 3, max: 200 }),
  body('body').optional().trim().isLength({ min: 50 }),
  body('excerpt').optional().trim().isLength({ max: 500 }),
  body('tags').optional().isArray({ max: 10 }),
  body('scheduledAt').optional({ nullable: true }).isISO8601(),
  body('status').optional().isIn(['draft', 'published', 'archived']),
  body('coverImageUrl').optional({ nullable: true }).isURL({ require_tld: false, protocols: ['http','https'], require_protocol: true }),
];

module.exports = { validate, createPostRules, updatePostRules };
