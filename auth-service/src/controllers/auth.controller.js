const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const UserModel = require('../models/user.model');
const TokenModel = require('../models/token.model');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  getRefreshTokenExpiry,
} = require('../utils/jwt');
const logger = require('../utils/logger');

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

async function register(req, res, next) {
  try {
    const { email, username, password, fullName } = req.body;

    const existingEmail = await UserModel.findByEmail(email);
    if (existingEmail) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const existingUsername = await UserModel.findByUsername(username);
    if (existingUsername) {
      return res.status(409).json({ success: false, message: 'Username already taken' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await UserModel.create({ email, username, password: hashedPassword, fullName });

    logger.info('New user registered', { userId: user.id, email: user.email });

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const tokenPayload = { 
    sub: user.id,
    email: user.email,
    role: user.role,
    username: user.username,
    fullName: user.full_name};
    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken({ sub: user.id, jti: uuidv4() });

    await TokenModel.saveRefreshToken(user.id, refreshToken, getRefreshTokenExpiry());

    res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS);

    const { password: _, ...safeUser } = user;

    logger.info('User logged in', { userId: user.id });

    res.json({
      success: true,
      data: {
        accessToken,
        user: safeUser,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Refresh token required' });
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    const stored = await TokenModel.findRefreshToken(token);
    if (!stored) {
      return res.status(401).json({ success: false, message: 'Refresh token revoked' });
    }

    const user = await UserModel.findById(payload.sub);
    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    // Rotate refresh token
    const newRefreshToken = generateRefreshToken({ sub: user.id, jti: uuidv4() });
    if (!await TokenModel.rotate(token, newRefreshToken, getRefreshTokenExpiry())) {
      return res.status(401).json({ message: 'Session already rotated' });
    }

    const accessToken = generateAccessToken({ sub: user.id, email: user.email, role: user.role,username: user.username, fullName: user.full_name });

    res.cookie('refreshToken', newRefreshToken, COOKIE_OPTIONS);

    res.json({ success: true, data: { accessToken } });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const token = req.cookies?.refreshToken || req.body?.refreshToken;
    if (token) {
      await TokenModel.deleteRefreshToken(token);
    }
    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

async function logoutAll(req, res, next) {
  try {
    await TokenModel.deleteAllUserTokens(req.user.sub);
    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out from all devices' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await UserModel.findById(req.user.sub);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const userWithPassword = await UserModel.findByEmail(req.user.email);

    const isMatch = await bcrypt.compare(currentPassword, userWithPassword.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    await UserModel.updatePassword(req.user.sub, hashed);
    await TokenModel.deleteAllUserTokens(req.user.sub);
    res.clearCookie('refreshToken');

    res.json({ success: true, message: 'Password changed. Please log in again.' });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refresh, logout, logoutAll, me, changePassword };
