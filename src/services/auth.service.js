'use strict';

const bcrypt = require('bcryptjs');
const { User } = require('../models');
const db = require('../models');
const { generateAccessToken, generateRefreshToken, verifyToken, decodeToken } = require('../utils/jwt');

const register = async ({ name, email, password, role }) => {
  const existing = await User.findOne({ where: { email: email.toLowerCase() } });
  if (existing) {
    const err = new Error('Email already exists');
    err.statusCode = 409;
    throw err;
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password: hashed,
    role: role || 'user',
  });

  return user.toSafeJSON();
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ where: { email: email.toLowerCase() } });
  if (!user) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  if (!user.is_active) {
    const err = new Error('Account is disabled');
    err.statusCode = 403;
    throw err;
  }

  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const payload = { id: user.id, email: user.email, role: user.role };
  const accessToken = generateAccessToken(payload);
  const refreshToken = generateRefreshToken(payload);

  await user.update({ refresh_token: refreshToken });

  return { accessToken, refreshToken, user: user.toSafeJSON() };
};

const logout = async (token) => {
  const decoded = decodeToken(token);
  const expiresAt = new Date(decoded.exp * 1000);

  await db.sequelize.query(
    'INSERT INTO token_blacklist (token, expires_at) VALUES (?, ?)',
    { replacements: [token, expiresAt] }
  );

  // Find user and clear refresh token
  if (decoded?.id) {
    await User.update({ refresh_token: null }, { where: { id: decoded.id } });
  }
};

const refreshTokens = async (refreshToken) => {
  let decoded;
  try {
    decoded = verifyToken(refreshToken);
  } catch {
    const err = new Error('Invalid or expired refresh token');
    err.statusCode = 401;
    throw err;
  }

  const user = await User.findOne({ where: { id: decoded.id, refresh_token: refreshToken } });
  if (!user) {
    const err = new Error('Refresh token not found or already revoked');
    err.statusCode = 401;
    throw err;
  }

  const payload = { id: user.id, email: user.email, role: user.role };
  const newAccessToken = generateAccessToken(payload);
  const newRefreshToken = generateRefreshToken(payload);

  await user.update({ refresh_token: newRefreshToken });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};

const getMe = async (userId) => {
  const user = await User.findByPk(userId);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  return user.toSafeJSON();
};

module.exports = { register, login, logout, refreshTokens, getMe };
