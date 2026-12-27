const { query } = require('./config/db');
const axios = require('axios');

module.exports = async function reconcile() {
  const { rows } = await query(`
    SELECT s.post_id, s.version, count(c.id)::int AS total FROM comment_sync s
    LEFT JOIN comments c ON c.post_id=s.post_id AND NOT c.is_deleted
    WHERE s.pending GROUP BY s.post_id ORDER BY s.post_id LIMIT 50`);
  for (const row of rows) {
    const url = process.env.POST_SERVICE_URL || 'http://localhost:3002';
    await axios.post(url + '/api/posts/internal/comment-count', {
      postId: row.post_id, version: Number(row.version), count: row.total
    }, { timeout: 3000, headers: { 'x-internal-token': process.env.INTERNAL_TOKEN } });
    await query('UPDATE comment_sync SET pending=false WHERE post_id=$1 AND version=$2',
      [row.post_id, row.version]);
  }
};
