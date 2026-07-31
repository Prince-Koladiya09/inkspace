const { searchPosts, indexPost, removePost } = require('../config/elasticsearch');
const logger = require('../utils/logger');

// GET /api/search?q=text&tags=js,node&author=john&page=1&limit=10
async function search(req, res, next) {
  try {
    const { q, tags, author, page, limit } = req.query;

    const tagList = tags
      ? tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];

    const results = await searchPosts({
      query:          q || '',
      tags:           tagList,
      authorUsername: author,
      page:           Math.max(1, parseInt(page) || 1),
      limit:          Math.min(50, parseInt(limit) || 10),
    });

    res.json({ success: true, data: results });
  } catch (err) {
    next(err);
  }
}

// POST /api/search/index — manually re-index a post (admin only)
async function manualIndex(req, res, next) {
  try {
    const post = req.body;
    if (!post.postId) return res.status(400).json({ success: false, message: 'postId required' });
    await indexPost(post);
    res.json({ success: true, message: 'Post indexed' });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/search/index/:postId — remove from index (admin only)
async function removeIndex(req, res, next) {
  try {
    await removePost(req.params.postId);
    res.json({ success: true, message: 'Post removed from index' });
  } catch (err) {
    next(err);
  }
}

module.exports = { search, manualIndex, removeIndex };
