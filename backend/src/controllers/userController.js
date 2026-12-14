const userService = require('../services/userService');
const { validationResult } = require('express-validator');
const logger = require('../utils/logger');

class UserController {
  async getProfile(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await userService.getProfile(userId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get profile error:', error);
      next(error);
    }
  }

  async updateProfile(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user.id;
      const { username, email, preferences } = req.body;

      const result = await userService.updateProfile(userId, { username, email, preferences });

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: result
      });
    } catch (error) {
      logger.error('Update profile error:', error);
      next(error);
    }
  }

  async changePassword(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user.id;
      const { currentPassword, newPassword } = req.body;

      await userService.changePassword(userId, currentPassword, newPassword);

      res.json({
        success: true,
        message: 'Password changed successfully'
      });
    } catch (error) {
      logger.error('Change password error:', error);
      next(error);
    }
  }

  async deleteAccount(req, res, next) {
    try {
      const userId = req.user.id;
      const { password } = req.body;

      await userService.deleteAccount(userId, password);

      res.json({
        success: true,
        message: 'Account deleted successfully'
      });
    } catch (error) {
      logger.error('Delete account error:', error);
      next(error);
    }
  }

  async getUserSettings(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await userService.getUserSettings(userId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get user settings error:', error);
      next(error);
    }
  }

  async updateUserSettings(req, res, next) {
    try {
      const userId = req.user.id;
      const settings = req.body;

      const result = await userService.updateUserSettings(userId, settings);

      res.json({
        success: true,
        message: 'Settings updated successfully',
        data: result
      });
    } catch (error) {
      logger.error('Update user settings error:', error);
      next(error);
    }
  }

  async getUserActivity(req, res, next) {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 20 } = req.query;

      const result = await userService.getUserActivity(userId, {
        page: parseInt(page),
        limit: parseInt(limit)
      });

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get user activity error:', error);
      next(error);
    }
  }
}

module.exports = new UserController();
