// src/utils/response.js

/**
 * Standard success response
 */
const success = (res, data = {}, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    status: 'success',
    message,
    data,
  });
};

/**
 * Standard created response
 */
const created = (res, data = {}, message = 'Created successfully') => {
  return success(res, data, message, 201);
};

/**
 * Standard error response
 */
const error = (res, message = 'Something went wrong', statusCode = 500, errors = null) => {
  const body = { status: 'error', message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
};

/**
 * Validation error response
 */
const validationError = (res, errors) => {
  return res.status(422).json({
    status: 'error',
    message: 'Validation failed',
    errors,
  });
};

/**
 * Not found response
 */
const notFound = (res, resource = 'Resource') => {
  return error(res, `${resource} not found`, 404);
};

/**
 * Unauthorized response
 */
const unauthorized = (res, message = 'Unauthorized') => {
  return error(res, message, 401);
};

/**
 * Forbidden response
 */
const forbidden = (res, message = 'Forbidden') => {
  return error(res, message, 403);
};

/**
 * Paginate helper - wraps data with pagination metadata
 */
const paginate = (res, rows, total, page, limit, message = 'Success') => {
  return res.status(200).json({
    status: 'success',
    message,
    data: rows,
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit),
    },
  });
};

module.exports = { success, created, error, validationError, notFound, unauthorized, forbidden, paginate };
