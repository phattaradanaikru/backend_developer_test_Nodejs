'use strict';

const { Op } = require('sequelize');
const { User } = require('../models');

const getAllUsers = async ({ page = 1, limit = 10, search, role, sort = 'created_at', order = 'desc' }) => {
  const parsedPage = Math.max(1, parseInt(page));
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit)));
  const offset = (parsedPage - 1) * parsedLimit;

  const allowedSort = ['created_at', 'name', 'email'];
  const allowedOrder = ['asc', 'desc'];
  const sortField = allowedSort.includes(sort) ? sort : 'created_at';
  const sortOrder = allowedOrder.includes(order.toLowerCase()) ? order.toUpperCase() : 'DESC';

  const where = {};
  if (search) {
    where[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { email: { [Op.like]: `%${search}%` } },
    ];
  }
  if (role && ['admin', 'user'].includes(role)) {
    where.role = role;
  }

  const { count, rows } = await User.findAndCountAll({
    where,
    attributes: { exclude: ['password', 'refresh_token'] },
    limit: parsedLimit,
    offset,
    order: [[sortField, sortOrder]],
  });

  return {
    users: rows,
    pagination: {
      currentPage: parsedPage,
      totalPages: Math.ceil(count / parsedLimit),
      totalItems: count,
      itemsPerPage: parsedLimit,
    },
  };
};

const getUserById = async (id) => {
  const user = await User.findByPk(id, {
    attributes: { exclude: ['password', 'refresh_token'] },
  });
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  return user;
};

const updateUser = async (id, { name, email, password }) => {
  const user = await User.findByPk(id);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  const updates = {};
  if (name) updates.name = name;
  if (email) {
    const lower = email.toLowerCase();
    const existing = await User.findOne({ where: { email: lower } });
    if (existing && existing.id !== id) {
      const err = new Error('Email already exists');
      err.statusCode = 409;
      throw err;
    }
    updates.email = lower;
  }
  if (password) {
    const bcrypt = require('bcryptjs');
    updates.password = await bcrypt.hash(password, 10);
  }

  await user.update(updates);
  return user.toSafeJSON();
};

const deleteUser = async (id) => {
  const user = await User.findByPk(id);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  await user.destroy();
};

const setUserStatus = async (id, is_active) => {
  const user = await User.findByPk(id);
  if (!user) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }
  await user.update({ is_active });
  return user.toSafeJSON();
};

module.exports = { getAllUsers, getUserById, updateUser, deleteUser, setUserStatus };
