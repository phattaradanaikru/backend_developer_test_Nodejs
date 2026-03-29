'use strict';

const { error } = require('../utils/response');

// eslint-disable-next-line no-unused-vars
const globalErrorHandler = (err, req, res, next) => {
  console.error('[Error]', err.message);

  // Sequelize unique constraint
  if (err.name === 'SequelizeUniqueConstraintError') {
    return error(res, 'Email already exists', 409);
  }

  // Sequelize validation
  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map((e) => ({ field: e.path, message: e.message }));
    return error(res, 'Validation failed', 400, errors);
  }

  // Never expose stack trace in production
  const statusCode = err.statusCode || 500;
  const message =
    process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message;

  return error(res, message, statusCode);
};

const notFound = (req, res) => {
  return error(res, `Route ${req.originalUrl} not found`, 404);
};

module.exports = { globalErrorHandler, notFound };
