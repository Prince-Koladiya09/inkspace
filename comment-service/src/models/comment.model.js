const { query } = require('../config/db');

async function createComment({ postId, parentId, authorId, authorUsername, authorName, authorAvatar, body }) {
  const result = await query(
    `INSERT INTO comments (post_id, parent_id, author_id, author_username, author_name, author_avatar, body)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [postId, parentId || null, authorId, authorUsername, authorName, authorAvatar, body]
  );
  return result.rows[0];
}

async function getCommentsByPost(postId, page = 1, limit = 20) {
  const offset = (page - 1) * limit;
  // Fetch top-level comments
  const result = await query(
    `SELECT * FROM comments
     WHERE post_id = $1 AND parent_id IS NULL AND is_deleted = FALSE
     ORDER BY created_at ASC
     LIMIT $2 OFFSET $3`,
    [postId, limit, offset]
  );
  const countRes = await query(
    'SELECT COUNT(*) FROM comments WHERE post_id = $1 AND parent_id IS NULL AND is_deleted = FALSE',
    [postId]
  );
  return { comments: result.rows, total: parseInt(countRes.rows[0].count) };
}

async function getReplies(parentId) {
  const result = await query(
    `SELECT * FROM comments
     WHERE parent_id = ANY($1::uuid[]) AND is_deleted = FALSE
     ORDER BY created_at ASC`,
    [parentId]
  );
  return result.rows;
}

async function findById(id) {
  const result = await query('SELECT * FROM comments WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function updateComment(id, body) {
  const result = await query(
    'UPDATE comments SET body = $1, is_edited = TRUE WHERE id = $2 RETURNING *',
    [body, id]
  );
  return result.rows[0];
}

async function softDeleteComment(id) {
  const result = await query(
    `UPDATE comments
     SET is_deleted = TRUE, body = '[deleted]'
     WHERE id = $1 RETURNING *`,
    [id]
  );
  return result.rows[0];
}

async function likeComment(commentId, userId) {
  // Insert like, return whether it was new or removed (toggle)
  const existing = await query(
    'SELECT 1 FROM comment_likes WHERE comment_id = $1 AND user_id = $2',
    [commentId, userId]
  );

  if (existing.rows.length > 0) {
    await query('DELETE FROM comment_likes WHERE comment_id = $1 AND user_id = $2', [commentId, userId]);
    await query('UPDATE comments SET like_count = GREATEST(0, like_count - 1) WHERE id = $1', [commentId]);
    return { liked: false };
  } else {
    await query('INSERT INTO comment_likes (comment_id, user_id) VALUES ($1, $2)', [commentId, userId]);
    await query('UPDATE comments SET like_count = like_count + 1 WHERE id = $1', [commentId]);
    return { liked: true };
  }
}

async function countByPost(postId) {
  const res = await query(
    'SELECT COUNT(*) FROM comments WHERE post_id = $1 AND is_deleted = FALSE',
    [postId]
  );
  return parseInt(res.rows[0].count);
}

module.exports = {
  createComment, getCommentsByPost, getReplies,
  findById, updateComment, softDeleteComment, likeComment, countByPost,
};
