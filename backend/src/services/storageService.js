const fs = require('fs-extra');
const path = require('path');
const File = require('../models/File');
const User = require('../models/User');
const logger = require('../utils/logger');
const { emitToUser } = require('../utils/socket');

const getDiskInfo = (storagePath) => {
  return new Promise((resolve, reject) => {
    require('fs').statfs(storagePath, (err, stats) => {
      if (err) {
        // Fallback if statfs fails
        resolve({ total: 100 * 1024 * 1024 * 1024, free: 50 * 1024 * 1024 * 1024 });
      } else {
        const total = stats.bsize * stats.blocks;
        const free = stats.bsize * stats.bfree;
        resolve({ total, free });
      }
    });
  });
};

class StorageService {
  constructor() {
    this.storagePath = process.env.STORAGE_PATH || './storage';
  }

  async getStorageInfo(userId) {
    try {
      const diskInfo = await getDiskInfo(this.storagePath);
      const userStats = await File.getStats(userId);
      const user = await User.findById(userId);
      const quota = user?.storageQuota || diskInfo.free;

      return {
        total: diskInfo.total,
        free: diskInfo.free,
        used: diskInfo.total - diskInfo.free,
        userUsed: userStats.totalSize,
        userQuota: quota,
        userAvailable: Math.max(0, quota - userStats.totalSize),
        usagePercentage: (userStats.totalSize / quota) * 100,
        fileCount: userStats.totalFiles
      };
    } catch (error) {
      logger.error('Get storage info service error:', error);
      throw error;
    }
  }

  async getStorageUsage(userId, period = '7d') {
    try {
      const usageData = await File.getUsageHistory(userId, period);
      return {
        period,
        data: usageData,
        totalFiles: usageData.reduce((sum, day) => sum + day.fileCount, 0),
        totalSize: usageData.reduce((sum, day) => sum + day.size, 0)
      };
    } catch (error) {
      logger.error('Get storage usage service error:', error);
      throw error;
    }
  }

  async getStorageAnalytics(userId, type = 'overview') {
    try {
      let analytics;
      switch (type) {
        case 'overview':
          analytics = await this.getOverviewAnalytics(userId);
          break;
        case 'fileTypes':
          analytics = await this.getFileTypeAnalytics(userId);
          break;
        case 'growth':
          analytics = await this.getGrowthAnalytics(userId);
          break;
        default:
          throw new Error('Invalid analytics type');
      }
      return analytics;
    } catch (error) {
      logger.error('Get storage analytics service error:', error);
      throw error;
    }
  }

  async getOverviewAnalytics(userId) {
    try {
      const stats = await File.getStats(userId);
      const recentFiles = await File.getRecentFiles(userId, 10);
      const largeFiles = await File.getLargeFiles(userId, 10);
      return {
        totalFiles: stats.totalFiles,
        totalSize: stats.totalSize,
        averageFileSize: stats.totalFiles > 0 ? stats.totalSize / stats.totalFiles : 0,
        recentFiles,
        largeFiles,
        storageEfficiency: await this.calculateStorageEfficiency(userId)
      };
    } catch (error) {
      logger.error('Get overview analytics service error:', error);
      throw error;
    }
  }

  async getFileTypeAnalytics(userId) {
    try {
      const typeStats = await File.getTypeStats(userId);
      return {
        distribution: typeStats,
        mostCommon: typeStats.sort((a, b) => b.count - a.count)[0],
        largestByType: typeStats.sort((a, b) => b.totalSize - a.totalSize)[0]
      };
    } catch (error) {
      logger.error('Get file type analytics service error:', error);
      throw error;
    }
  }

  async getGrowthAnalytics(userId) {
    try {
      const growthData = await File.getGrowthData(userId);
      return {
        dailyGrowth: growthData.daily,
        weeklyGrowth: growthData.weekly,
        monthlyGrowth: growthData.monthly,
        projectedGrowth: this.calculateProjectedGrowth(growthData)
      };
    } catch (error) {
      logger.error('Get growth analytics service error:', error);
      throw error;
    }
  }

  async optimizeStorage(userId) {
    try {
      const optimizations = [];
      const duplicates = await File.findDuplicates(userId);
      if (duplicates.length > 0) {
        optimizations.push({
          type: 'duplicates',
          count: duplicates.length,
          potentialSavings: duplicates.reduce((sum, dup) => sum + dup.size, 0)
        });
      }
      const oldFiles = await File.findOldUnusedFiles(userId, 90);
      if (oldFiles.length > 0) {
        optimizations.push({
          type: 'old_files',
          count: oldFiles.length,
          potentialSavings: oldFiles.reduce((sum, file) => sum + file.size, 0)
        });
      }
      const largeFiles = await File.findLargeFiles(userId, 100 * 1024 * 1024);
      if (largeFiles.length > 0) {
        optimizations.push({
          type: 'compression',
          count: largeFiles.length,
          potentialSavings: largeFiles.reduce((sum, file) => sum + file.size * 0.3, 0)
        });
      }
      return {
        optimizations,
        totalPotentialSavings: optimizations.reduce((sum, opt) => sum + opt.potentialSavings, 0)
      };
    } catch (error) {
      logger.error('Storage optimization service error:', error);
      throw error;
    }
  }

  async getStorageRecommendations(userId) {
    try {
      const storageInfo = await this.getStorageInfo(userId);
      const recommendations = [];
      if (storageInfo.usagePercentage > 80) {
        recommendations.push({
          type: 'quota_warning',
          priority: 'high',
          message: 'Storage usage is above 80%. Consider cleaning up old files.',
          action: 'cleanup'
        });
      }
      if (storageInfo.usagePercentage > 90) {
        recommendations.push({
          type: 'quota_critical',
          priority: 'critical',
          message: 'Storage usage is above 90%. Immediate cleanup required.',
          action: 'urgent_cleanup'
        });
      }
      const analytics = await this.getStorageAnalytics(userId, 'overview');
      if (analytics.storageEfficiency < 70) {
        recommendations.push({
          type: 'efficiency',
          priority: 'medium',
          message: 'Storage efficiency is low. Consider optimizing file organization.',
          action: 'optimize'
        });
      }
      return recommendations;
    } catch (error) {
      logger.error('Get storage recommendations service error:', error);
      throw error;
    }
  }

  async setStorageQuota(userId, quota) {
    try {
      await User.update(userId, { storageQuota: quota });
      emitToUser(userId, 'quota-updated', { quota, timestamp: new Date() });
      return { quota };
    } catch (error) {
      logger.error('Set storage quota service error:', error);
      throw error;
    }
  }

  async getStorageHealth(userId) {
    try {
      const storageInfo = await this.getStorageInfo(userId);
      const diskInfo = await getDiskInfo(this.storagePath);
      return {
        status: storageInfo.usagePercentage > 90 ? 'critical' :
                storageInfo.usagePercentage > 80 ? 'warning' : 'healthy',
        diskHealth: {
          availableSpace: diskInfo.free,
          totalSpace: diskInfo.total,
          usagePercentage: ((diskInfo.total - diskInfo.free) / diskInfo.total) * 100
        },
        userStorage: {
          used: storageInfo.userUsed,
          quota: storageInfo.userQuota,
          usagePercentage: storageInfo.usagePercentage
        },
        lastChecked: new Date()
      };
    } catch (error) {
      logger.error('Get storage health service error:', error);
      throw error;
    }
  }

  async calculateStorageEfficiency(userId) {
    try {
      const stats = await File.getStats(userId);
      const duplicates = await File.findDuplicates(userId);
      const duplicateSize = duplicates.reduce((sum, dup) => sum + dup.size, 0);
      const efficiency = ((stats.totalSize - duplicateSize) / stats.totalSize) * 100;
      return Math.max(0, Math.min(100, efficiency));
    } catch (error) {
      logger.error('Calculate storage efficiency service error:', error);
      return 100;
    }
  }

  calculateProjectedGrowth(growthData) {
    try {
      const recentGrowth = growthData.daily.slice(-7);
      const averageDailyGrowth = recentGrowth.reduce((sum, day) => sum + day.size, 0) / recentGrowth.length;
      return {
        daily: averageDailyGrowth,
        weekly: averageDailyGrowth * 7,
        monthly: averageDailyGrowth * 30,
        yearly: averageDailyGrowth * 365
      };
    } catch (error) {
      logger.error('Calculate projected growth service error:', error);
      return { daily: 0, weekly: 0, monthly: 0, yearly: 0 };
    }
  }
}

module.exports = new StorageService();
