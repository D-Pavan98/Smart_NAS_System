const backupService = require('../services/backupService');
const { validationResult } = require('express-validator');
const logger = require('../utils/logger');

class BackupController {
  async createBackup(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user.id;
      const { name, files, schedule, compression = true } = req.body;

      const result = await backupService.createBackup(userId, { name, files, schedule, compression });

      res.status(201).json({
        success: true,
        message: 'Backup created successfully',
        data: result
      });
    } catch (error) {
      logger.error('Create backup error:', error);
      next(error);
    }
  }

  async getBackups(req, res, next) {
    try {
      const userId = req.user.id;
      const { page = 1, limit = 20, status } = req.query;

      const result = await backupService.getBackups(userId, {
        page: parseInt(page),
        limit: parseInt(limit),
        status
      });

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get backups error:', error);
      next(error);
    }
  }

  async getBackup(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const result = await backupService.getBackup(id, userId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get backup error:', error);
      next(error);
    }
  }

  async restoreBackup(req, res, next) {
    try {
      const { id } = req.params;
      const { destination } = req.body;
      const userId = req.user.id;

      const result = await backupService.restoreBackup(id, userId, destination);

      res.json({
        success: true,
        message: 'Backup restoration started',
        data: result
      });
    } catch (error) {
      logger.error('Restore backup error:', error);
      next(error);
    }
  }

  async deleteBackup(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      await backupService.deleteBackup(id, userId);

      res.json({
        success: true,
        message: 'Backup deleted successfully'
      });
    } catch (error) {
      logger.error('Delete backup error:', error);
      next(error);
    }
  }

  async scheduleBackup(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const userId = req.user.id;
      const { name, files, schedule, compression = true, retention } = req.body;

      const result = await backupService.scheduleBackup(userId, {
        name,
        files,
        schedule,
        compression,
        retention
      });

      res.status(201).json({
        success: true,
        message: 'Backup scheduled successfully',
        data: result
      });
    } catch (error) {
      logger.error('Schedule backup error:', error);
      next(error);
    }
  }

  async getScheduledBackups(req, res, next) {
    try {
      const userId = req.user.id;
      const result = await backupService.getScheduledBackups(userId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get scheduled backups error:', error);
      next(error);
    }
  }

  async updateScheduledBackup(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const updates = req.body;

      const result = await backupService.updateScheduledBackup(id, userId, updates);

      res.json({
        success: true,
        message: 'Scheduled backup updated successfully',
        data: result
      });
    } catch (error) {
      logger.error('Update scheduled backup error:', error);
      next(error);
    }
  }

  async deleteScheduledBackup(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      await backupService.deleteScheduledBackup(id, userId);

      res.json({
        success: true,
        message: 'Scheduled backup deleted successfully'
      });
    } catch (error) {
      logger.error('Delete scheduled backup error:', error);
      next(error);
    }
  }

  async getBackupHistory(req, res, next) {
    try {
      const userId = req.user.id;
      const { period = '30d' } = req.query;

      const result = await backupService.getBackupHistory(userId, period);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Get backup history error:', error);
      next(error);
    }
  }

  async downloadBackup(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const result = await backupService.downloadBackup(id, userId);

      res.set({
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${result.filename}"`
      });

      result.stream.pipe(res);
    } catch (error) {
      logger.error('Download backup error:', error);
      next(error);
    }
  }
}

module.exports = new BackupController();
