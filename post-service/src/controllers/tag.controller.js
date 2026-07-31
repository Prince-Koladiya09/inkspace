const Post = require('../models/post.model');

// GET /api/tags — all tags with post counts
async function listTags(req, res, next) {
  try {
    const tags = await Post.aggregate([
      { $match: { status: 'published' } },
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 100 },
      { $project: { _id: 0, tag: '$_id', count: 1 } },
    ]);
    res.json({ success: true, data: { tags } });
  } catch (err) {
    next(err);
  }
}

// GET /api/tags/:tag/posts
async function postsByTag(req, res, next) {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;
    const tag   = req.params.tag.toLowerCase();

    const filter = { status: 'published', tags: tag };
    const [posts, total] = await Promise.all([
      Post.find(filter, '-body -revisions').sort({ publishedAt: -1 }).skip(skip).limit(limit).lean(),
      Post.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: { tag, posts, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listTags, postsByTag };
