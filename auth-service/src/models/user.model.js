const { query } = require('../config/db');

const SAFE_COLUMNS = 'id, email, username, role, full_name, bio, avatar_url, is_active, is_verified, created_at, updated_at';

async function findByEmail(email) {
  const result = await query(
    'SELECT * FROM users WHERE email = $1 AND is_active = TRUE',
    [email.toLowerCase()]
  );
  return result.rows[0] || null;
}

async function findById(id) {
  const result = await query(
    `SELECT ${SAFE_COLUMNS} FROM users WHERE id = $1 AND is_active = TRUE`,
    [id]
  );
  return result.rows[0] || null;
}

async function findByUsername(username) {
  const result = await query(
    `SELECT ${SAFE_COLUMNS} FROM users WHERE username = $1 AND is_active = TRUE`,
    [username.toLowerCase()]
  );
  return result.rows[0] || null;
}

async function create({ email, username, password, fullName, role = 'reader' }) {
  const result = await query(
    `INSERT INTO users (email, username, password, full_name, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${SAFE_COLUMNS}`,
    [email.toLowerCase(), username.toLowerCase(), password, fullName, role]
  );
  return result.rows[0];
}

async function updateById(id, fields) {
  const allowed = ['full_name', 'bio', 'avatar_url', 'is_verified'];
  const updates = [];
  const values = [];
  let idx = 1;

  for (const [key, val] of Object.entries(fields)) {
    if (val !== undefined && allowed.includes(key)) {
      updates.push(`${key} = $${idx++}`);
      values.push(val);
    }
  }

  if (updates.length === 0) return findById(id);

  values.push(id);
  const result = await query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING ${SAFE_COLUMNS}`,
    values
  );
  return result.rows[0];
}

async function updatePassword(id, hashedPassword) {
  await query('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, id]);
}

async function deactivate(id) {
  await query('UPDATE users SET is_active = FALSE WHERE id = $1', [id]);
}

module.exports = { findByEmail, findById, findByUsername, create, updateById, updatePassword, deactivate };
