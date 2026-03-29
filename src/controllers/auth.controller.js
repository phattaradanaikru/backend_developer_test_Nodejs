'use strict';

const authService = require('../services/auth.service');
const { success, error } = require('../utils/response');

const register = async (req, res, next) => {
  try {
    const user = await authService.register(req.body);
    return success(res, { user }, 201);
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { accessToken, refreshToken, user } = await authService.login(req.body);
    return success(res, { accessToken, refreshToken, user });
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    await authService.logout(req.token);
    return res.status(204).send();
  } catch (err) {
    next(err);
  }
};

const me = async (req, res, next) => {
  try {
    const user = await authService.getMe(req.user.id);
    return success(res, { user });
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return error(res, 'Refresh token is required', 400);
    }
    const tokens = await authService.refreshTokens(refreshToken);
    return success(res, tokens);
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, logout, me, refresh };
