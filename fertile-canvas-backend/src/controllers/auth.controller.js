// src/controllers/auth.controller.js
const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../config/database');
const { saveOTP, verifyOTP, sendOTP } = require('../utils/otp');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken, revokeRefreshToken, revokeAllRefreshTokens } = require('../utils/jwt');
const { success, created, error, unauthorized, notFound } = require('../utils/response');

// ─── STEP 1: Request OTP ────────────────────────────────────────────────────
exports.requestOTP = async (req, res, next) => {
  try {
    const { phone } = req.body;

    // Normalize phone to E.164 with Sri Lanka prefix
    const normalized = phone.startsWith('+') ? phone : `+94${phone.replace(/^0/, '')}`;

    // Check if user exists
    const userRes = await query(`SELECT id FROM "user" WHERE phone = $1`, [normalized]);
    const userId = userRes.rows[0]?.id || null;

    const code = await saveOTP(normalized, userId);
    const result = await sendOTP(normalized, code);

    if (!result.success && process.env.NODE_ENV !== 'development') {
      return error(res, 'Failed to send OTP. Please try again.', 503);
    }

    return success(res, {
      phone: normalized,
      expires_in: parseInt(process.env.OTP_EXPIRES_IN_MINUTES || 10) * 60,
    }, 'OTP sent successfully');
  } catch (err) {
    next(err);
  }
};

// ─── STEP 2a: Verify OTP (Login existing user) ──────────────────────────────
exports.verifyOTPLogin = async (req, res, next) => {
  try {
    const { phone, otp } = req.body;
    const normalized = phone.startsWith('+') ? phone : `+94${phone.replace(/^0/, '')}`;

    const { valid, reason } = await verifyOTP(normalized, otp);
    if (!valid) return unauthorized(res, reason);

    const userRes = await query(`SELECT * FROM "user" WHERE phone = $1`, [normalized]);
    if (!userRes.rows[0]) {
      // User doesn't exist yet - signal frontend to show registration
      return success(res, { requires_registration: true, phone: normalized }, 'OTP verified. Please complete registration.');
    }

    const user = userRes.rows[0];
    const accessToken = generateAccessToken(user);
    const refreshToken = await generateRefreshToken(user.id);

    return success(res, {
      access_token: accessToken,
      refresh_token: refreshToken,
      user: { id: user.id, name: user.name, phone: user.phone, preferred_lang: user.preferred_lang },
    }, 'Login successful');
  } catch (err) {
    next(err);
  }
};

// ─── Register new user after OTP verification ────────────────────────────────
exports.register = async (req, res, next) => {
  try {
    const { phone, name, national_id, password, otp, preferred_lang = 'en' } = req.body;
    const normalized = phone.startsWith('+') ? phone : `+94${phone.replace(/^0/, '')}`;

    // Verify OTP
    const { valid, reason } = await verifyOTP(normalized, otp);
    if (!valid) return unauthorized(res, reason);

    // Check duplicate
    const existing = await query(`SELECT id FROM "user" WHERE phone = $1`, [normalized]);
    if (existing.rows[0]) return error(res, 'Phone number already registered', 409);

    const password_hash = password ? await bcrypt.hash(password, 12) : null;

    const newUser = await query(
      `INSERT INTO "user" (phone, name, national_id, password_hash, preferred_lang)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, phone, name, preferred_lang, created_at`,
      [normalized, name, national_id, password_hash, preferred_lang]
    );

    const user = newUser.rows[0];
    const accessToken = generateAccessToken(user);
    const refreshToken = await generateRefreshToken(user.id);

    return created(res, {
      access_token: accessToken,
      refresh_token: refreshToken,
      user,
    }, 'Account created successfully');
  } catch (err) {
    next(err);
  }
};

// ─── Password Reset - Request ────────────────────────────────────────────────
exports.requestPasswordReset = async (req, res, next) => {
  try {
    const { phone } = req.body;
    const normalized = phone.startsWith('+') ? phone : `+94${phone.replace(/^0/, '')}`;

    const userRes = await query(`SELECT id FROM "user" WHERE phone = $1`, [normalized]);
    // Always return success to prevent phone enumeration
    if (userRes.rows[0]) {
      const code = await saveOTP(normalized, userRes.rows[0].id);
      await sendOTP(normalized, code);
    }

    return success(res, {}, 'If this number is registered, you will receive an OTP.');
  } catch (err) {
    next(err);
  }
};

// ─── Password Reset - Confirm ────────────────────────────────────────────────
exports.confirmPasswordReset = async (req, res, next) => {
  try {
    const { phone, otp, new_password } = req.body;
    const normalized = phone.startsWith('+') ? phone : `+94${phone.replace(/^0/, '')}`;

    const { valid, reason } = await verifyOTP(normalized, otp);
    if (!valid) return unauthorized(res, reason);

    const hash = await bcrypt.hash(new_password, 12);
    const result = await query(
      `UPDATE "user" SET password_hash = $1, updated_at = NOW() WHERE phone = $2 RETURNING id`,
      [hash, normalized]
    );

    if (!result.rows[0]) return notFound(res, 'User');

    return success(res, {}, 'Password reset successfully. Please login.');
  } catch (err) {
    next(err);
  }
};

// ─── Refresh Access Token ────────────────────────────────────────────────────
exports.refreshToken = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) return unauthorized(res, 'Refresh token required');

    const tokenData = await verifyRefreshToken(refresh_token);
    if (!tokenData) return unauthorized(res, 'Invalid or expired refresh token');

    await revokeRefreshToken(refresh_token);

    const user = { id: tokenData.user_id, phone: tokenData.phone };
    const newAccess = generateAccessToken(user);
    const newRefresh = await generateRefreshToken(user.id);

    return success(res, {
      access_token: newAccess,
      refresh_token: newRefresh,
    }, 'Token refreshed');
  } catch (err) {
    next(err);
  }
};

// ─── Logout ──────────────────────────────────────────────────────────────────
exports.logout = async (req, res, next) => {
  try {
    const { refresh_token, all_devices = false } = req.body;

    if (all_devices) {
      await revokeAllRefreshTokens(req.user.id);
    } else if (refresh_token) {
      await revokeRefreshToken(refresh_token);
    }

    return success(res, {}, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
};

// ─── Get Current User ────────────────────────────────────────────────────────
exports.getMe = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, phone, name, national_id, preferred_lang, created_at FROM "user" WHERE id = $1`,
      [req.user.id]
    );
    return success(res, result.rows[0], 'Profile fetched');
  } catch (err) {
    next(err);
  }
};

// ─── Update Profile ──────────────────────────────────────────────────────────
exports.updateMe = async (req, res, next) => {
  try {
    const { name, national_id, preferred_lang } = req.body;
    const result = await query(
      `UPDATE "user" SET
        name = COALESCE($1, name),
        national_id = COALESCE($2, national_id),
        preferred_lang = COALESCE($3, preferred_lang),
        updated_at = NOW()
       WHERE id = $4
       RETURNING id, phone, name, national_id, preferred_lang`,
      [name, national_id, preferred_lang, req.user.id]
    );
    return success(res, result.rows[0], 'Profile updated');
  } catch (err) {
    next(err);
  }
};
