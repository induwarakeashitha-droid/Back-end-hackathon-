// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const rateLimit = require('express-rate-limit');

// OTP rate limiter: max 5 OTPs per 15 minutes per IP
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.OTP_RATE_LIMIT_MAX) || 5,
  message: { status: 'error', message: 'Too many OTP requests. Please wait 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// ─── Validation rules ─────────────────────────────────────────────────────────
const phoneValidation = body('phone')
  .trim()
  .notEmpty().withMessage('Phone number is required')
  .matches(/^(\+94|0)?[0-9]{9,10}$/).withMessage('Enter a valid Sri Lankan phone number');

const otpValidation = body('otp')
  .trim()
  .notEmpty().withMessage('OTP is required')
  .isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
  .isNumeric().withMessage('OTP must be numeric');

const passwordValidation = body('password')
  .optional()
  .isLength({ min: 8 }).withMessage('Password must be at least 8 characters');

const newPasswordValidation = body('new_password')
  .notEmpty().withMessage('New password is required')
  .isLength({ min: 8 }).withMessage('Password must be at least 8 characters');

// ─── Routes ───────────────────────────────────────────────────────────────────

// @POST /api/auth/otp/request
// Request OTP for login or registration
router.post('/otp/request',
  otpLimiter,
  [phoneValidation],
  validate,
  authController.requestOTP
);

// @POST /api/auth/otp/verify
// Verify OTP and login (or signal registration needed)
router.post('/otp/verify',
  [phoneValidation, otpValidation],
  validate,
  authController.verifyOTPLogin
);

// @POST /api/auth/register
// Register new account after OTP verification
router.post('/register',
  [
    phoneValidation,
    body('name').trim().notEmpty().withMessage('Full name is required').isLength({ max: 150 }),
    body('national_id').optional().trim().isLength({ min: 9, max: 12 }).withMessage('Invalid National ID'),
    otpValidation,
    passwordValidation,
    body('preferred_lang').optional().isIn(['en', 'si', 'ta']).withMessage('Language must be en, si, or ta'),
  ],
  validate,
  authController.register
);

// @POST /api/auth/password/request-reset
// Request OTP for password reset
router.post('/password/request-reset',
  otpLimiter,
  [phoneValidation],
  validate,
  authController.requestPasswordReset
);

// @POST /api/auth/password/confirm-reset
// Confirm OTP and set new password
router.post('/password/confirm-reset',
  [phoneValidation, otpValidation, newPasswordValidation],
  validate,
  authController.confirmPasswordReset
);

// @POST /api/auth/token/refresh
// Refresh access token using refresh token
router.post('/token/refresh',
  body('refresh_token').notEmpty().withMessage('Refresh token is required'),
  validate,
  authController.refreshToken
);

// @POST /api/auth/logout  [Protected]
// Logout (revoke refresh token)
router.post('/logout',
  protect,
  authController.logout
);

// @GET /api/auth/me  [Protected]
// Get current user profile
router.get('/me', protect, authController.getMe);

// @PATCH /api/auth/me  [Protected]
// Update current user profile
router.patch('/me',
  protect,
  [
    body('name').optional().trim().isLength({ min: 2, max: 150 }),
    body('preferred_lang').optional().isIn(['en', 'si', 'ta']),
  ],
  validate,
  authController.updateMe
);

module.exports = router;
