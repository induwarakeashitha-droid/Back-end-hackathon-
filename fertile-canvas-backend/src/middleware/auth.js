// src/middleware/auth.js
const { verifyAccessToken } = require('../utils/jwt');
const { unauthorized } = require('../utils/response');
const { query } = require('../config/database');

/**
 * Protect routes - verify JWT access token
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return unauthorized(res, 'No token provided. Please login.');
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    // Fetch fresh user from DB
    const result = await query(
      `SELECT id, phone, name, preferred_lang FROM "user" WHERE id = $1`,
      [decoded.id]
    );

    if (!result.rows[0]) {
      return unauthorized(res, 'User no longer exists.');
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return unauthorized(res, 'Token expired. Please login again.');
    }
    if (err.name === 'JsonWebTokenError') {
      return unauthorized(res, 'Invalid token.');
    }
    return unauthorized(res, 'Authentication failed.');
  }
};

/**
 * Optional auth - attach user if token present, but don't block
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = verifyAccessToken(token);
      const result = await query(
        `SELECT id, phone, name, preferred_lang FROM "user" WHERE id = $1`,
        [decoded.id]
      );
      req.user = result.rows[0] || null;
    }
  } catch {
    req.user = null;
  }
  next();
};

module.exports = { protect, optionalAuth };
