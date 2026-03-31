// src/utils/jwt.js
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '30d';

/**
 * Generate access token
 */
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, phone: user.phone },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

/**
 * Generate refresh token and store in DB
 */
const generateRefreshToken = async (userId) => {
  const token = uuidv4() + '-' + uuidv4();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  await query(
    `INSERT INTO refresh_token (user_id, token, expires_at) VALUES ($1, $2, $3)`,
    [userId, token, expiresAt]
  );

  return token;
};

/**
 * Verify access token
 */
const verifyAccessToken = (token) => {
  return jwt.verify(token, JWT_SECRET);
};

/**
 * Verify refresh token from DB
 */
const verifyRefreshToken = async (token) => {
  const res = await query(
    `SELECT rt.*, u.id as user_id, u.phone, u.name
     FROM refresh_token rt
     JOIN "user" u ON u.id = rt.user_id
     WHERE rt.token = $1 AND rt.expires_at > NOW()`,
    [token]
  );
  return res.rows[0] || null;
};

/**
 * Revoke a refresh token
 */
const revokeRefreshToken = async (token) => {
  await query(`DELETE FROM refresh_token WHERE token = $1`, [token]);
};

/**
 * Revoke all refresh tokens for a user (logout all devices)
 */
const revokeAllRefreshTokens = async (userId) => {
  await query(`DELETE FROM refresh_token WHERE user_id = $1`, [userId]);
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  revokeRefreshToken,
  revokeAllRefreshTokens,
};
