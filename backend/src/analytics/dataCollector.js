const EventEmitter = require('events');
const logger = require('../utils/logger');

class DataCollector extends EventEmitter {
  constructor() {
    super();
    this.metrics = new Map();
    this.realTimeData = new Map();
    this.collectionInterval = null;
    this.startCollection();
  }

  startCollection() {
    // Collect metrics every 30 seconds
    this.collectionInterval = setInterval(() => {
      this.collectSystemMetrics();
      this.collectUserMetrics();
    }, 30000);

    logger.info('Data collection started');
  }

  stopCollection() {
    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
      this.collectionInterval = null;
      logger.info('Data collection stopped');
    }
  }

  async collectSystemMetrics() {
    try {
      const metrics = {
        timestamp: new Date(),
        cpu: await this.getCPUUsage(),
        memory: await this.getMemoryUsage(),
        disk: await this.getDiskUsage(),
        network: await this.getNetworkUsage()
      };

      this.metrics.set('system', metrics);
      this.emit('system-metrics', metrics);
    } catch (error) {
      logger.error('Collect system metrics error:', error);
    }
  }

  async collectUserMetrics() {
    try {
      // This would typically collect per-user metrics
      // For now, we'll emit a generic event
      this.emit('user-metrics', {
        timestamp: new Date(),
        activeUsers: await this.getActiveUserCount(),
        totalOperations: await this.getTotalOperations()
      });
    } catch (error) {
      logger.error('Collect user metrics error:', error);
    }
  }

  recordFileUpload(userId, fileData) {
    try {
      const timestamp = new Date();
      const event = {
        type: 'file_upload',
        userId,
        timestamp,
        data: {
          fileId: fileData.id,
          fileName: fileData.name,
          fileSize: fileData.size,
          mimeType: fileData.mimeType,
          uploadTime: fileData.uploadTime
        }
      };

      this.recordEvent(event);
      this.updateRealTimeData(userId, 'uploads', event);
    } catch (error) {
      logger.error('Record file upload error:', error);
    }
  }

  recordFileDownload(userId, fileData) {
    try {
      const timestamp = new Date();
      const event = {
        type: 'file_download',
        userId,
        timestamp,
        data: {
          fileId: fileData.id,
          fileName: fileData.name,
          fileSize: fileData.size,
          downloadTime: timestamp
        }
      };

      this.recordEvent(event);
      this.updateRealTimeData(userId, 'downloads', event);
    } catch (error) {
      logger.error('Record file download error:', error);
    }
  }

  recordUserLogin(userId, loginData) {
    try {
      const timestamp = new Date();
      const event = {
        type: 'user_login',
        userId,
        timestamp,
        data: {
          ipAddress: loginData.ipAddress,
          userAgent: loginData.userAgent,
          loginTime: timestamp
        }
      };

      this.recordEvent(event);
      this.updateRealTimeData(userId, 'logins', event);
    } catch (error) {
      logger.error('Record user login error:', error);
    }
  }

  recordStorageOperation(userId, operation, operationData) {
    try {
      const timestamp = new Date();
      const event = {
        type: 'storage_operation',
        userId,
        timestamp,
        data: {
          operation,
          ...operationData,
          operationTime: timestamp
        }
      };

      this.recordEvent(event);
      this.updateRealTimeData(userId, 'storage_ops', event);
    } catch (error) {
      logger.error('Record storage operation error:', error);
    }
  }

  recordEvent(event) {
    try {
      // Store event for analytics
      const userEvents = this.metrics.get(`events_${event.userId}`) || [];
      userEvents.push(event);
      
      // Keep only last 1000 events per user to prevent memory issues
      if (userEvents.length > 1000) {
        userEvents.splice(0, userEvents.length - 1000);
      }
      
      this.metrics.set(`events_${event.userId}`, userEvents);
      
      // Emit event for real-time updates
      this.emit('event-recorded', event);
    } catch (error) {
      logger.error('Record event error:', error);
    }
  }

  updateRealTimeData(userId, dataType, data) {
    try {
      if (!this.realTimeData.has(userId)) {
        this.realTimeData.set(userId, {
          uploads: [],
          downloads: [],
          logins: [],
          storage_ops: []
        });
      }

      const userData = this.realTimeData.get(userId);
      userData[dataType].push(data);

      // Keep only last 100 items per data type
      if (userData[dataType].length > 100) {
        userData[dataType].splice(0, userData[dataType].length - 100);
      }

      // Emit real-time update
      this.emit('real-time-update', {
        userId,
        dataType,
        data
      });
    } catch (error) {
      logger.error('Update real-time data error:', error);
    }
  }

  getMetrics(type = 'system') {
    return this.metrics.get(type) || null;
  }

  getUserMetrics(userId) {
    return {
      events: this.metrics.get(`events_${userId}`) || [],
      realTimeData: this.realTimeData.get(userId) || {}
    };
  }

  getRealTimeData(userId = null) {
    if (userId) {
      return this.realTimeData.get(userId) || null;
    }
    
    // Return all real-time data
    const allData = {};
    for (const [userId, data] of this.realTimeData.entries()) {
      allData[userId] = data;
    }
    return allData;
  }

  async getCPUUsage() {
    try {
      const cpus = require('os').cpus();
      let totalIdle = 0;
      let totalTick = 0;

      cpus.forEach(cpu => {
        for (const type in cpu.times) {
          totalTick += cpu.times[type];
        }
        totalIdle += cpu.times.idle;
      });

      return {
        usage: 100 - (totalIdle / totalTick * 100),
        cores: cpus.length,
        timestamp: new Date()
      };
    } catch (error) {
      logger.error('Get CPU usage error:', error);
      return { usage: 0, cores: 0, timestamp: new Date() };
    }
  }

  async getMemoryUsage() {
    try {
      const os = require('os');
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;

      return {
        total: totalMem,
        free: freeMem,
        used: usedMem,
        usage: (usedMem / totalMem) * 100,
        timestamp: new Date()
      };
    } catch (error) {
      logger.error('Get memory usage error:', error);
      return { total: 0, free: 0, used: 0, usage: 0, timestamp: new Date() };
    }
  }

  async getDiskUsage() {
    try {
      const fs = require('fs');
      const stats = fs.statSync('.');
      
      // This is a simplified disk usage calculation
      // In a real implementation, you'd use a proper disk usage library
      return {
        total: 0, // Would need proper disk usage calculation
        free: 0,
        used: 0,
        usage: 0,
        timestamp: new Date()
      };
    } catch (error) {
      logger.error('Get disk usage error:', error);
      return { total: 0, free: 0, used: 0, usage: 0, timestamp: new Date() };
    }
  }

  async getNetworkUsage() {
    try {
      // This would typically use network monitoring libraries
      // For now, return mock data
      return {
        bytesIn: Math.random() * 1000000,
        bytesOut: Math.random() * 1000000,
        timestamp: new Date()
      };
    } catch (error) {
      logger.error('Get network usage error:', error);
      return { bytesIn: 0, bytesOut: 0, timestamp: new Date() };
    }
  }

  async getActiveUserCount() {
    try {
      // This would typically check active sessions or recent activity
      // For now, return a mock value
      return Math.floor(Math.random() * 100);
    } catch (error) {
      logger.error('Get active user count error:', error);
      return 0;
    }
  }

  async getTotalOperations() {
    try {
      // This would typically count operations from a database
      // For now, return a mock value
      return Math.floor(Math.random() * 10000);
    } catch (error) {
      logger.error('Get total operations error:', error);
      return 0;
    }
  }

  getAggregatedMetrics(userId, period = '1h') {
    try {
      const events = this.metrics.get(`events_${userId}`) || [];
      const now = new Date();
      let periodStart;

      switch (period) {
        case '1h':
          periodStart = new Date(now.getTime() - 60 * 60 * 1000);
          break;
        case '24h':
          periodStart = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case '7d':
          periodStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        default:
          periodStart = new Date(now.getTime() - 60 * 60 * 1000);
      }

      const periodEvents = events.filter(event => event.timestamp >= periodStart);
      
      const aggregated = {
        period,
        totalEvents: periodEvents.length,
        fileUploads: periodEvents.filter(e => e.type === 'file_upload').length,
        fileDownloads: periodEvents.filter(e => e.type === 'file_download').length,
        userLogins: periodEvents.filter(e => e.type === 'user_login').length,
        storageOperations: periodEvents.filter(e => e.type === 'storage_operation').length,
        timestamp: now
      };

      return aggregated;
    } catch (error) {
      logger.error('Get aggregated metrics error:', error);
      return null;
    }
  }

  clearUserData(userId) {
    try {
      this.metrics.delete(`events_${userId}`);
      this.realTimeData.delete(userId);
      logger.info(`Cleared data for user ${userId}`);
    } catch (error) {
      logger.error('Clear user data error:', error);
    }
  }

  exportMetrics(userId = null) {
    try {
      const exportData = {
        timestamp: new Date(),
        system: this.getMetrics('system'),
        users: {}
      };

      if (userId) {
        exportData.users[userId] = this.getUserMetrics(userId);
      } else {
        // Export all user data
        for (const [key, value] of this.metrics.entries()) {
          if (key.startsWith('events_')) {
            const userId = key.replace('events_', '');
            exportData.users[userId] = this.getUserMetrics(userId);
          }
        }
      }

      return exportData;
    } catch (error) {
      logger.error('Export metrics error:', error);
      return null;
    }
  }
}

module.exports = new DataCollector();
