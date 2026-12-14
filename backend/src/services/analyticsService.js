const File = require('../models/File');
const Activity = require('../models/Activity');
const User = require('../models/User');
const logger = require('../utils/logger');

class AnalyticsService {
  async getDashboardStats(userId, period = '7d') {
    try {
      const [
        fileStats,
        storageStats,
        recentActivity,
        accessStats
      ] = await Promise.all([
        File.getStats(userId),
        File.getStorageStats(userId, period),
        Activity.getRecentActivity(userId, 5),
        File.getAccessStats(userId, period)
      ]);

      return {
        files: {
          total: fileStats.totalFiles,
          totalSize: fileStats.totalSize,
          averageSize: fileStats.totalFiles > 0 ? fileStats.totalSize / fileStats.totalFiles : 0
        },
        storage: storageStats,
        activity: {
          recent: recentActivity,
          totalAccess: accessStats.totalAccess,
          uniqueFiles: accessStats.uniqueFiles
        },
        period
      };
    } catch (error) {
      logger.error('Get dashboard stats service error:', error);
      throw error;
    }
  }

  async getFileAnalytics(userId, options = {}) {
    try {
      const { period = '30d', type } = options;

      const [
        fileTypeStats,
        uploadTrends,
        accessPatterns,
        growthData
      ] = await Promise.all([
        File.getTypeStats(userId),
        File.getUploadTrends(userId, period),
        File.getAccessPatterns(userId, period),
        File.getGrowthData(userId, period)
      ]);

      let filteredTypeStats = fileTypeStats;
      if (type) {
        filteredTypeStats = fileTypeStats.filter(stat => 
          stat.type.toLowerCase().includes(type.toLowerCase())
        );
      }

      return {
        fileTypes: filteredTypeStats,
        uploadTrends,
        accessPatterns,
        growth: growthData,
        period
      };
    } catch (error) {
      logger.error('Get file analytics service error:', error);
      throw error;
    }
  }

  async getUsageAnalytics(userId, options = {}) {
    try {
      const { period = '30d', granularity = 'daily' } = options;

      const [
        usageTrends,
        bandwidthUsage,
        peakUsageTimes,
        userBehavior
      ] = await Promise.all([
        File.getUsageTrends(userId, period, granularity),
        File.getBandwidthUsage(userId, period),
        File.getPeakUsageTimes(userId, period),
        this.getUserBehaviorAnalytics(userId, period)
      ]);

      return {
        trends: usageTrends,
        bandwidth: bandwidthUsage,
        peakTimes: peakUsageTimes,
        behavior: userBehavior,
        period,
        granularity
      };
    } catch (error) {
      logger.error('Get usage analytics service error:', error);
      throw error;
    }
  }

  async getPerformanceMetrics(userId, period = '24h') {
    try {
      const [
        uploadSpeeds,
        downloadSpeeds,
        errorRates,
        responseTimes
      ] = await Promise.all([
        File.getUploadSpeedMetrics(userId, period),
        File.getDownloadSpeedMetrics(userId, period),
        File.getErrorRates(userId, period),
        File.getResponseTimeMetrics(userId, period)
      ]);

      return {
        upload: uploadSpeeds,
        download: downloadSpeeds,
        errors: errorRates,
        responseTimes,
        period
      };
    } catch (error) {
      logger.error('Get performance metrics service error:', error);
      throw error;
    }
  }

  async getAccessPatterns(userId, period = '30d') {
    try {
      const [
        mostAccessedFiles,
        accessFrequency,
        timeBasedPatterns,
        geographicPatterns
      ] = await Promise.all([
        File.getMostAccessedFiles(userId, period, 10),
        File.getAccessFrequency(userId, period),
        File.getTimeBasedAccessPatterns(userId, period),
        File.getGeographicAccessPatterns(userId, period)
      ]);

      return {
        mostAccessed: mostAccessedFiles,
        frequency: accessFrequency,
        timePatterns: timeBasedPatterns,
        geographic: geographicPatterns,
        period
      };
    } catch (error) {
      logger.error('Get access patterns service error:', error);
      throw error;
    }
  }

  async getStorageTrends(userId, period = '90d') {
    try {
      const [
        storageGrowth,
        typeDistribution,
        cleanupEffectiveness,
        projectionData
      ] = await Promise.all([
        File.getStorageGrowth(userId, period),
        File.getStorageTypeDistribution(userId),
        File.getCleanupEffectiveness(userId, period),
        this.getStorageProjection(userId, period)
      ]);

      return {
        growth: storageGrowth,
        distribution: typeDistribution,
        cleanup: cleanupEffectiveness,
        projection: projectionData,
        period
      };
    } catch (error) {
      logger.error('Get storage trends service error:', error);
      throw error;
    }
  }

  async generateReport(userId, options = {}) {
    try {
      const { type, period, format = 'json' } = options;

      let reportData;

      switch (type) {
        case 'usage':
          reportData = await this.getUsageAnalytics(userId, { period });
          break;
        case 'storage':
          reportData = await this.getStorageTrends(userId, period);
          break;
        case 'performance':
          reportData = await this.getPerformanceMetrics(userId, period);
          break;
        case 'access':
          reportData = await this.getAccessPatterns(userId, period);
          break;
        case 'comprehensive':
          reportData = await this.getComprehensiveReport(userId, period);
          break;
        default:
          throw new Error('Invalid report type');
      }

      if (format === 'csv') {
        return this.convertToCSV(reportData, type);
      }

      return reportData;
    } catch (error) {
      logger.error('Generate report service error:', error);
      throw error;
    }
  }

  async getRealTimeStats(userId) {
    try {
      const [
        currentUploads,
        currentDownloads,
        activeConnections,
        systemLoad
      ] = await Promise.all([
        File.getCurrentUploads(userId),
        File.getCurrentDownloads(userId),
        File.getActiveConnections(userId),
        this.getSystemLoad()
      ]);

      return {
        uploads: currentUploads,
        downloads: currentDownloads,
        connections: activeConnections,
        system: systemLoad,
        timestamp: new Date()
      };
    } catch (error) {
      logger.error('Get real-time stats service error:', error);
      throw error;
    }
  }

  async getUserBehaviorAnalytics(userId, period) {
    try {
      const [
        sessionData,
        featureUsage,
        retentionMetrics,
        engagementScore
      ] = await Promise.all([
        Activity.getSessionData(userId, period),
        Activity.getFeatureUsage(userId, period),
        Activity.getRetentionMetrics(userId, period),
        this.calculateEngagementScore(userId, period)
      ]);

      return {
        sessions: sessionData,
        features: featureUsage,
        retention: retentionMetrics,
        engagement: engagementScore
      };
    } catch (error) {
      logger.error('Get user behavior analytics service error:', error);
      throw error;
    }
  }

  async getStorageProjection(userId, period) {
    try {
      const growthData = await File.getGrowthData(userId, period);
      const currentStorage = await File.getStorageStats(userId);

      // Simple linear projection
      const dailyGrowthRate = this.calculateGrowthRate(growthData);
      const projections = {
        '30d': currentStorage.used + (dailyGrowthRate * 30),
        '60d': currentStorage.used + (dailyGrowthRate * 60),
        '90d': currentStorage.used + (dailyGrowthRate * 90)
      };

      return {
        current: currentStorage,
        growthRate: dailyGrowthRate,
        projections
      };
    } catch (error) {
      logger.error('Get storage projection service error:', error);
      throw error;
    }
  }

  async getComprehensiveReport(userId, period) {
    try {
      const [
        dashboardStats,
        fileAnalytics,
        usageAnalytics,
        storageTrends,
        performanceMetrics
      ] = await Promise.all([
        this.getDashboardStats(userId, period),
        this.getFileAnalytics(userId, { period }),
        this.getUsageAnalytics(userId, { period }),
        this.getStorageTrends(userId, period),
        this.getPerformanceMetrics(userId, period)
      ]);

      return {
        summary: dashboardStats,
        files: fileAnalytics,
        usage: usageAnalytics,
        storage: storageTrends,
        performance: performanceMetrics,
        generatedAt: new Date(),
        period
      };
    } catch (error) {
      logger.error('Get comprehensive report service error:', error);
      throw error;
    }
  }

  async calculateEngagementScore(userId, period) {
    try {
      const activity = await Activity.getEngagementData(userId, period);
      
      // Simple engagement score calculation
      const loginFrequency = activity.loginCount / 30; // Daily average
      const fileInteraction = activity.fileActions / activity.loginCount || 0;
      const featureUsage = activity.uniqueFeaturesUsed / 10; // Assuming 10 total features
      
      const score = Math.min(100, (loginFrequency * 30) + (fileInteraction * 40) + (featureUsage * 30));
      
      return {
        score: Math.round(score),
        components: {
          loginFrequency: Math.min(100, loginFrequency * 100),
          fileInteraction: Math.min(100, fileInteraction * 100),
          featureUsage: Math.min(100, featureUsage * 100)
        }
      };
    } catch (error) {
      logger.error('Calculate engagement score service error:', error);
      return { score: 0, components: { loginFrequency: 0, fileInteraction: 0, featureUsage: 0 } };
    }
  }

  calculateGrowthRate(growthData) {
    try {
      if (!growthData || growthData.length < 2) {
        return 0;
      }

      const sortedData = growthData.sort((a, b) => new Date(a.date) - new Date(b.date));
      const firstValue = sortedData[0].size;
      const lastValue = sortedData[sortedData.length - 1].size;
      const daysDiff = Math.ceil((new Date(lastValue.date) - new Date(firstValue.date)) / (1000 * 60 * 60 * 24));

      return daysDiff > 0 ? (lastValue.size - firstValue.size) / daysDiff : 0;
    } catch (error) {
      logger.error('Calculate growth rate service error:', error);
      return 0;
    }
  }

  convertToCSV(data, reportType) {
    try {
      // This is a simplified CSV conversion
      // In a real implementation, you'd want more sophisticated CSV generation
      const headers = Object.keys(data).join(',');
      const values = Object.values(data).map(v => 
        typeof v === 'object' ? JSON.stringify(v) : v
      ).join(',');
      
      return `${headers}\n${values}`;
    } catch (error) {
      logger.error('Convert to CSV service error:', error);
      throw error;
    }
  }

  async getSystemLoad() {
    try {
      // This would typically use system monitoring libraries
      // For now, return mock data
      return {
        cpu: Math.random() * 100,
        memory: Math.random() * 100,
        disk: Math.random() * 100,
        network: Math.random() * 100
      };
    } catch (error) {
      logger.error('Get system load service error:', error);
      return { cpu: 0, memory: 0, disk: 0, network: 0 };
    }
  }
}

module.exports = new AnalyticsService();
