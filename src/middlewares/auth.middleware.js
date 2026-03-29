'use strict';

const { verifyToken } = require('../utils/jwt');
const { error } = require('../utils/response');
const db = require('../models');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 'Access token is required', 401);
    }

    const token = authHeader.split(' ')[1];

    // Check blacklist
    const blacklisted = await db.sequelize.query(
      'SELECT id FROM token_blacklist WHERE token = ? AND expires_at > NOW()',
      { replacements: [token], type: db.Sequelize.QueryTypes.SELECT }
    );
    if (blacklisted.length > 0) {
      return error(res, 'Token has been revoked', 401);
    }

    const decoded = verifyToken(token);
    req.user = decoded;
    req.token = token;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return error(res, 'Token has expired', 401);
    }
    return error(res, 'Invalid token', 401);
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return error(res, 'Admin access required', 403);
  }
  next();
};

const requireOwnerOrAdmin = (req, res, next) => {
  const targetId = parseInt(req.params.id);
  if (req.user.role !== 'admin' && req.user.id !== targetId) {
    return error(res, 'Access denied', 403);
  }
  next();
};

module.exports = { authenticate, requireAdmin, requireOwnerOrAdmin };
