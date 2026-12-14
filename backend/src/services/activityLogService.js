const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class ActivityLogService {
  constructor() {
    this.logLevels = {
      INFO: 'info',
      WARNING: 'warning',
      ERROR: 'error'
    };
  }

  async logActivity(userId, action, details = {}, metadata = {}) {
    try {
      const activity = {
        id: uuidv4(),
        userId,
        action,
        details: JSON.stringify(details),
        metadata: JSON.stringify(metadata),
        ipAddress: metadata.ipAddress || null,
        userAgent: metadata.userAgent || null,
        timestamp: new Date(),
        level: this.logLevels.INFO
      };

      // Store activity in database
      await this.saveActivity(activity);
      
      // Emit real-time activity update
      const { emitToUser } = require('../utils/socket');
      emitToUser(userId, 'activity-logged', {
        activity: {
          ...activity,
          details: JSON.parse(activity.details),
          metadata: JSON.parse(activity.metadata)
        }
      });

      return activity;
    } catch (error) {
      logger.error('Error logging activity:', error);
      throw error;
    }
  }

  async saveActivity(activity) {
    try {
      // This would typically save to a database table
      // For now, we'll use a simple in-memory approach or log to file
      logger.info('Activity logged:', {
        userId: activity.userId,
        action: activity.action,
        timestamp: activity.timestamp
      });
      
      // TODO: Replace with actual database save
      // await Activity.create(activity);
    } catch (error) {
      logger.error('Error saving activity:', error);
      throw error;
    }
  }

  async getUserActivities(userId, options = {}) {
    try {
      const { limit = 50, offset = 0, action, startDate, endDate } = options;
      
      // TODO: Replace with actual database query
      // const activities = await Activity.findAll({
      //   userId,
      //   action,
      //   startDate,
      //   endDate
      // }, {
      //   limit,
      //   offset,
      //   sortBy: 'timestamp',
      //   sortOrder: 'desc'
      // });

      // Mock data for now
      const mockActivities = [
        {
          id: uuidv4(),
          userId,
          action: 'login',
          details: { message: 'User logged in successfully' },
          metadata: { ipAddress: '192.168.1.100', userAgent: 'Mozilla/5.0...' },
          timestamp: new Date(Date.now() - 1000 * 60 * 5) // 5 minutes ago
        },
        {
          id: uuidv4(),
          userId,
          action: 'file_upload',
          details: { filename: 'document.pdf', size: 1024000 },
          metadata: { ipAddress: '192.168.1.100' },
          timestamp: new Date(Date.now() - 1000 * 60 * 15) // 15 minutes ago
        },
        {
          id: uuidv4(),
          userId,
          action: 'file_download',
          details: { filename: 'presentation.pptx' },
          metadata: { ipAddress: '192.168.1.100' },
          timestamp: new Date(Date.now() - 1000 * 60 * 30) // 30 minutes ago
        }
      ];

      return mockActivities;
    } catch (error) {
      logger.error('Error getting user activities:', error);
      throw error;
    }
  }

  async getAllActivities(options = {}) {
    try {
      const { limit = 100, offset = 0, action, userId, startDate, endDate } = options;
      
      // TODO: Replace with actual database query
      // const activities = await Activity.findAll({
      //   action,
      //   userId,
      //   startDate,
      //   endDate
      // }, {
      //   limit,
      //   offset,
      //   sortBy: 'timestamp',
      //   sortOrder: 'desc'
      // });

      return [];
    } catch (error) {
      logger.error('Error getting all activities:', error);
      throw error;
    }
  }

  async getActivityStats(userId, days = 7) {
    try {
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      
      // TODO: Replace with actual database aggregation
      // const stats = await Activity.getStats(userId, startDate);
      
      // Mock stats
      const stats = {
        total: 25,
        uploads: 8,
        downloads: 12,
        deletions: 2,
        logins: 3,
        byDay: [
          { date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), count: 3 },
          { date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), count: 4 },
          { date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), count: 2 },
          { date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), count: 5 },
          { date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), count: 6 },
          { date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), count: 3 },
          { date: new Date(), count: 2 }
        ]
      };

      return stats;
    } catch (error) {
      logger.error('Error getting activity stats:', error);
      throw error;
    }
  }

  async logFileUpload(userId, filename, fileSize, folderId = null) {
    return this.logActivity(userId, 'file_upload', {
      filename,
      fileSize,
      folderId
    });
  }

  async logFileDownload(userId, filename, fileId) {
    return this.logActivity(userId, 'file_download', {
      filename,
      fileId
    });
  }

  async logFileDelete(userId, filename, fileId) {
    return this.logActivity(userId, 'file_delete', {
      filename,
      fileId
    });
  }

  async logLogin(userId, success = true, error = null) {
    return this.logActivity(userId, 'login', {
      success,
      error: error || null
    });
  }

  async logFileShare(userId, filename, shareToken, permissions) {
    return this.logActivity(userId, 'file_share', {
      filename,
      shareToken,
      permissions
    });
  }

  async logBackup(userId, backupType, fileCount, totalSize) {
    return this.logActivity(userId, 'backup', {
      backupType,
      fileCount,
      totalSize
    });
  }
}

module.exports = new ActivityLogService();
