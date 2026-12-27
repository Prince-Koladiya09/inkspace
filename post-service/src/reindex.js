require('dotenv').config();
const Post = require('./models/post.model');
const { connectDB } = require('./config/db');

async function reindex() {
  await connectDB();
  const result = await Post.updateMany({}, [{
    $set: { pendingSync: true, syncVersion: { $ifNull: ['$syncVersion', Date.now()] } }
  }], { timestamps: false });
  console.log('Queued articles:', result.matchedCount);
}
reindex().catch(err => { console.error(err.message); process.exitCode = 1; })
  .finally(() => Post.db.close());
