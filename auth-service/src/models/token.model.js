const { query } = require('../config/db');

async function saveRefreshToken(userId, token, expiresAt) {
  await query(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
    [userId, token, expiresAt]
  );
}

async function findRefreshToken(token) {
  const result = await query(
    'SELECT * FROM refresh_tokens WHERE token = $1 AND expires_at > NOW()',
    [token]
  );
  return result.rows[0] || null;
}

async function deleteRefreshToken(token) {
  await query('DELETE FROM refresh_tokens WHERE token = $1', [token]);
}

async function deleteAllUserTokens(userId) {
  await query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
}

async function cleanExpiredTokens() {
  const result = await query('DELETE FROM refresh_tokens WHERE expires_at <= NOW()');
  return result.rowCount;
}

async function rotate(previous, replacement, expiry) {
  const result = await query(
    'UPDATE refresh_tokens SET token = $2, expires_at = $3 WHERE token = $1 AND expires_at > NOW()',
    [previous, replacement, expiry]
  );
  return result.rowCount === 1;
}

module.exports = {
  rotate,
  saveRefreshToken,
  findRefreshToken,
  deleteRefreshToken,
  deleteAllUserTokens,
  cleanExpiredTokens,
};
