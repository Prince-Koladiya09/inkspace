const UserModel = require('../models/user.model');
const { query } = require('../config/db');

async function getProfile(req, res, next) {
  try {
    const user = await UserModel.findByUsername(req.params.username);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const { id, username, full_name, bio, avatar_url, created_at } = user;
    res.json({ success: true, data: { user: { id, username, full_name, bio, avatar_url, created_at } } });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const { fullName, bio, avatarUrl } = req.body;
    const updated = await UserModel.updateById(req.user.sub, {
      full_name: fullName,
      bio,
      avatar_url: avatarUrl,
    });
    res.json({ success: true, data: { user: updated } });
  } catch (err) {
    next(err);
  }
}

// Admin: list all users with pagination
async function listUsers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;
    const role = req.query.role;

    let whereClause = 'WHERE is_active = TRUE';
    const params = [limit, offset];

    if (role) {
      whereClause += ` AND role = $${params.length + 1}`;
      params.push(role);
    }

    const countRes = await query(
      `SELECT COUNT(*) FROM users ${whereClause.replace('$3', '$1')}`,
      role ? [role] : []
    );

    const usersRes = await query(
      `SELECT id, email, username, role, full_name, bio, avatar_url, is_verified, created_at
       FROM users ${whereClause} ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
      params
    );

    res.json({
      success: true,
      data: {
        users: usersRes.rows,
        pagination: {
          total: parseInt(countRes.rows[0].count),
          page,
          limit,
          totalPages: Math.ceil(parseInt(countRes.rows[0].count) / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

// Internal route — called by other services to validate a user token payload
async function verifyUser(req, res, next) {
  try {
    const user = await UserModel.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

module.exports = { getProfile, updateProfile, listUsers, verifyUser };
