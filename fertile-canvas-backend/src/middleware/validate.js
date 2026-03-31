// src/middleware/validate.js
const { validationResult } = require('express-validator');
const { validationError } = require('../utils/response');

/**
 * Run validation rules and return 422 if any fail
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map(e => ({
      field: e.path,
      message: e.msg,
    }));
    return validationError(res, formatted);
  }
  next();
};

module.exports = validate;
