const Post = require('../models/post.model');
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

    const related = await Post.find({
      _id: { $ne: post._id }, tags: { $in: post.tags }, status: 'published'
    }, 'slug title').sort({publishedAt:-1}).limit(3).lean();
    res.json({ success: true, data: { post: { ...post, related } } });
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

    const filter = { authorId: req.user.sub, status: { $ne: 'deleted' } };
    if (['draft','published','archived'].includes(status)) filter.status = status;

    const [posts, total] = await Promise.all([
      Post.find(filter, '-body -revisions').sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Post.countDocuments(filter),
    ]);

    const { Entry } = require('../routes/library');
    const totals = await Entry.aggregate([
      { $match:{target:{$in:posts.map(p=>String(p._id))},kind:{$in:['like','bookmark','read']}} },
      { $group:{_id:{target:'$target',kind:'$kind'},total:{$sum:1}} }
    ]);
    for (const post of posts) {
      post.metrics = Object.fromEntries(totals.filter(t=>t._id.target===String(post._id))
        .map(t=>[t._id.kind,t.total]));
    }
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



    logger.info('Post created', { postId: post._id, status: post.status });
    res.status(201).json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/posts/:id — update post
async function updatePost(req, res, next) {
  try {
    const post = await Post.findOne({ _id: req.params.id, status: { $ne: 'deleted' } });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    // Only author or admin can update
    if (post.authorId !== req.user.sub && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const { title, body, excerpt, coverImageUrl, tags, seo, status, scheduledAt } = req.body;

    // Save current body as revision before overwriting
    if (body && body !== post.body) {
      post.revisions.push({ body: post.body, savedBy: req.user.sub });
      if (post.revisions.length > 10) post.revisions.shift(); // keep last 10
    }

    if (title)          post.title          = title;
    if (body)           post.body           = body;
    if (excerpt !== undefined)        post.excerpt        = excerpt;
    if (coverImageUrl !== undefined) post.coverImageUrl = coverImageUrl;
    if (tags)           post.tags           = tags;
    if (seo)            post.seo            = { ...post.seo, ...seo };
    if (status)         post.status         = status;
    if (scheduledAt !== undefined)    post.scheduledAt    = scheduledAt;

    await post.save();

    // Fire event if post just got published


    // Fire event if post got unpublished/archived


    res.json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/posts/:id
async function deletePost(req, res, next) {
  try {
    const post = await Post.findOne({ _id: req.params.id, status: { $ne: 'deleted' } });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    if (post.authorId !== req.user.sub && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    post.status = 'deleted';
    await post.save();

    res.json({ success: true, message: 'Post deleted' });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/posts/:id/publish
async function publishPost(req, res, next) {
  try {
    const post = await Post.findOne({ _id: req.params.id, status: { $ne: 'deleted' } });
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    if (post.authorId !== req.user.sub && !['admin', 'editor'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    if (post.status === 'published') {
      return res.status(400).json({ success: false, message: 'Post already published' });
    }

    post.status = 'published';
    await post.save();


    res.json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
}

// Internal route — called by Comment Service to update comment count
async function incrementCommentCount(req, res, next) {
  try {
    if (!process.env.INTERNAL_TOKEN || req.get('x-internal-token') !== process.env.INTERNAL_TOKEN) {
      return res.sendStatus(403);
    }
    const { postId, count, version } = req.body;
    if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(version)) return res.sendStatus(400);
    await Post.updateOne({
      _id: postId, $or: [{ countVersion: { $exists: false } }, { countVersion: { $lte: version } }]
    }, { $set: { commentCount: count, countVersion: version } }, { timestamps: false });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

async function editablePost(req, res, next) {
  try {
    const post = await Post.findOne({ _id: req.params.id, status: { $ne: 'deleted' } }).lean();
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
