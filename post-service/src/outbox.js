const Post = require('./models/post.model');
const { publishEvent } = require('./config/rabbitmq');

async function deliver(post, send = publishEvent) {
  const { _id, syncVersion, status, slug, title, body, tags, excerpt, authorId, authorUsername, publishedAt, viewCount } = post;
  const identity = { postId: String(_id), version: syncVersion };
  if (status === 'published') {
    await send('post.published', { ...identity, slug, title, body, tags, excerpt, authorId, authorUsername, publishedAt, viewCount });
  } else {
    await send(status === 'deleted' ? 'post.deleted' : 'post.unpublished', identity);
  }
  // A concurrent edit must remain pending even when this delivery succeeds.
  await Post.updateOne({ _id, syncVersion }, { $unset: { pendingSync: 1 } }, { timestamps: false });
}

async function flush() {
  const batch = await Post.find({ pendingSync: true }, '-revisions').limit(50).lean();
  for (const post of batch) await deliver(post);
}
module.exports = { deliver, flush };
