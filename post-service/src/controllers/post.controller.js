const Post = require('../models/post.model');
const { publishEvent } = require('../config/rabbitmq');
const logger = require('../utils/logger');

// GET /api/posts — list published posts with pagination & filters
async function listPosts(req, res, next) {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;
    const { tag, author } = req.query;

    const filter = { status: 'published' };
    if (tag)    filter.tags = tag.toLowerCase();
    if (author) filter.authorUsername = author.toLowerCase();

    const [posts, total] = await Promise.all([
      Post.find(filter, '-body -revisions')
          .sort({ publishedAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
      Post.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        posts,
        pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/posts/:slug — single published post (public)
async function getPostBySlug(req, res, next) {
  try {
    const post = await Post.findOneAndUpdate(
      { slug: req.params.slug, status: 'published' },
      { $inc: { viewCount: 1 } },
      { new: true, projection: '-revisions' }
    ).lean();

    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    res.json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
}

// GET /api/posts/my — author's own posts (all statuses)
async function myPosts(req, res, next) {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const skip  = (page - 1) * limit;
    const { status } = req.query;

    const filter = { authorId: req.user.sub };
    if (status) filter.status = status;

    const [posts, total] = await Promise.all([
      Post.find(filter, '-body -revisions').sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Post.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: { posts, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } },
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/posts — create post
async function createPost(req, res, next) {
  try {
    const { title, body, excerpt, coverImageUrl, tags, seo, status, scheduledAt } = req.body;

    const post = await Post.create({
      title, body, excerpt, coverImageUrl,
      tags: tags || [],
      seo: seo || {},
      status: status === 'published' ? 'published' : 'draft',
      scheduledAt,
      authorId:       req.user.sub,
      authorUsername: req.user.username,
      authorName:     req.user.fullName,
    });

    if (post.status === 'published') {
      await publishEvent('post.published', {
        postId:    post._id,
        slug:      post.slug,
        title:     post.title,
        excerpt:   post.excerpt,
        tags:      post.tags,
        authorId:  post.authorId,
        publishedAt: post.publishedAt,
      });
    }

    logger.info('Post created', { postId: post._id, status: post.status });
    res.status(201).json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/posts/:id — update post
async function updatePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    // Only author or admin can update
    if (post.authorId !== req.user.sub && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const { title, body, excerpt, coverImageUrl, tags, seo, status, scheduledAt } = req.body;
    const wasPublished = post.status === 'published';

    // Save current body as revision before overwriting
    if (body && body !== post.body) {
      post.revisions.push({ body: post.body, savedBy: req.user.sub });
      if (post.revisions.length > 10) post.revisions.shift(); // keep last 10
    }

    if (title)          post.title          = title;
    if (body)           post.body           = body;
    if (excerpt)        post.excerpt        = excerpt;
    if (coverImageUrl !== undefined) post.coverImageUrl = coverImageUrl;
    if (tags)           post.tags           = tags;
    if (seo)            post.seo            = { ...post.seo, ...seo };
    if (status)         post.status         = status;
    if (scheduledAt)    post.scheduledAt    = scheduledAt;

    await post.save();

    // Fire event if post just got published
    if (!wasPublished && post.status === 'published') {
      await publishEvent('post.published', {
        postId:    post._id,
        slug:      post.slug,
        title:     post.title,
        excerpt:   post.excerpt,
        tags:      post.tags,
        authorId:  post.authorId,
        publishedAt: post.publishedAt,
      });
    }

    // Fire event if post got unpublished/archived
    if (wasPublished && post.status !== 'published') {
      await publishEvent('post.unpublished', { postId: post._id, slug: post.slug });
    }

    res.json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/posts/:id
async function deletePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    if (post.authorId !== req.user.sub && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    await post.deleteOne();
    await publishEvent('post.deleted', { postId: post._id, slug: post.slug });

    res.json({ success: true, message: 'Post deleted' });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/posts/:id/publish
async function publishPost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    if (post.authorId !== req.user.sub && !['admin', 'editor'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    if (post.status === 'published') {
      return res.status(400).json({ success: false, message: 'Post already published' });
    }

    post.status = 'published';
    await post.save();

    await publishEvent('post.published', {
      postId:    post._id,
      slug:      post.slug,
      title:     post.title,
      excerpt:   post.excerpt,
      body:      post.body,
      tags:      post.tags,
      authorId:  post.authorId,
      authorUsername: post.authorUsername,
      publishedAt: post.publishedAt,
    });

    res.json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
}

// Internal route — called by Comment Service to update comment count
async function incrementCommentCount(req, res, next) {
  try {
    const { postId, delta = 1 } = req.body;
    await Post.findByIdAndUpdate(postId, { $inc: { commentCount: delta } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

async function editablePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id).lean();
    if (!post || (post.authorId !== req.user.sub && req.user.role !== 'admin')) {
      return res.status(404).json({ message: 'Article unavailable' });
    }
    res.json({ success: true, data: { post } });
  } catch (error) { next(error); }
}

module.exports = {
  editablePost,
  listPosts,
  getPostBySlug,
  myPosts,
  createPost,
  updatePost,
  deletePost,
  publishPost,
  incrementCommentCount,
};
