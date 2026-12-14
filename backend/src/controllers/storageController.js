const storageService = require('../services/storageService');
const { validationResult } = require('express-validator');
const logger = require('../utils/logger');

class StorageController {
  async getStorageInfo(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await storageService.getStorageInfo(userId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get storage info error:', error);
      next(error);
    }
  }

  async getStorageUsage(req, res, next) {
    try {
      const { period = '7d' } = req.query;
      const userId = req.user.id;

      const result = await storageService.getStorageUsage(userId, period);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get storage usage error:', error);
      next(error);
    }
  }

  async getStorageAnalytics(req, res, next) {
    try {
      const { type = 'overview' } = req.query;
      const userId = req.user.id;

      const result = await storageService.getStorageAnalytics(userId, type);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get storage analytics error:', error);
      next(error);
    }
  }

  async optimizeStorage(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await storageService.optimizeStorage(userId);

      res.json({
        success: true,
        message: 'Storage optimization completed',
        data: result
      });
    } catch (error) {
      logger.error('Storage optimization error:', error);
      next(error);
    }
  }

  async getStorageRecommendations(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await storageService.getStorageRecommendations(userId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get storage recommendations error:', error);
      next(error);
    }
  }

  async setStorageQuota(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { quota } = req.body;
      const userId = req.user.id;

      const result = await storageService.setStorageQuota(userId, quota);

      res.json({
        success: true,
        message: 'Storage quota updated successfully',
        data: result
      });
    } catch (error) {
      logger.error('Set storage quota error:', error);
      next(error);
    }
  }

  async getStorageHealth(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await storageService.getStorageHealth(userId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get storage health error:', error);
      next(error);
    }
  }
}

module.exports = new StorageController();
