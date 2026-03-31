// src/utils/otp.js
const { query } = require('../config/database');

const OTP_EXPIRES_MINUTES = parseInt(process.env.OTP_EXPIRES_IN_MINUTES) || 10;

/**
 * Generate a 6-digit OTP
 */
const generateOTPCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

/**
 * Save OTP to database
 */
const saveOTP = async (phone, userId = null) => {
  const code = generateOTPCode();
  const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);

  // Invalidate any existing OTPs for this phone
  await query(`UPDATE otp SET is_used = TRUE WHERE phone = $1 AND is_used = FALSE`, [phone]);

  await query(
    `INSERT INTO otp (user_id, phone, otp_code, expires_at) VALUES ($1, $2, $3, $4)`,
    [userId, phone, code, expiresAt]
  );

  return code;
};

/**
 * Verify an OTP
 */
const verifyOTP = async (phone, code) => {
  const res = await query(
    `SELECT * FROM otp
     WHERE phone = $1
       AND otp_code = $2
       AND is_used = FALSE
       AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [phone, code]
  );

  if (!res.rows[0]) {
    return { valid: false, reason: 'Invalid or expired OTP' };
  }

  // Mark as used
  await query(`UPDATE otp SET is_used = TRUE WHERE id = $1`, [res.rows[0].id]);

  return { valid: true, otp: res.rows[0] };
};

/**
 * Send OTP via Twilio (or log in development)
 */
const sendOTP = async (phone, code) => {
  if (process.env.NODE_ENV === 'development' || !process.env.TWILIO_ACCOUNT_SID) {
    // Development mode: just log it
    console.log(`\n📱 [DEV MODE] OTP for ${phone}: ${code}\n`);
    return { success: true, sid: 'dev-mode' };
  }

  try {
    const twilio = require('twilio');
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

    const message = await client.messages.create({
      body: `Your Fertile Canvas OTP is: ${code}. Valid for ${OTP_EXPIRES_MINUTES} minutes. Do not share this code.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone,
    });

    return { success: true, sid: message.sid };
  } catch (err) {
    console.error('[OTP Send Error]', err.message);
    return { success: false, error: err.message };
  }
};

module.exports = { generateOTPCode, saveOTP, verifyOTP, sendOTP };
