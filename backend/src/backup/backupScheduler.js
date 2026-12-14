const cron = require('node-cron');
const EventEmitter = require('events');
const logger = require('../utils/logger');
const backupService = require('../services/backupService');

class BackupScheduler extends EventEmitter {
  constructor() {
    super();
    this.scheduledTasks = new Map();
    this.isRunning = false;
    this.startScheduler();
  }

  startScheduler() {
    if (this.isRunning) {
      logger.warn('Backup scheduler is already running');
      return;
    }

    this.isRunning = true;
    logger.info('Backup scheduler started');
  }

  stopScheduler() {
    if (!this.isRunning) {
      logger.warn('Backup scheduler is not running');
      return;
    }

    // Stop all scheduled tasks
    for (const [taskId, task] of this.scheduledTasks.entries()) {
      task.stop();
    }
    this.scheduledTasks.clear();
    this.isRunning = false;
    
    logger.info('Backup scheduler stopped');
  }

  scheduleBackup(backupConfig) {
    try {
      const { id, userId, name, schedule, files, compression, retention } = backupConfig;

      if (this.scheduledTasks.has(id)) {
        // Update existing task
        this.scheduledTasks.get(id).stop();
      }

      // Validate cron expression
      if (!cron.validate(schedule)) {
        throw new Error(`Invalid cron expression: ${schedule}`);
      }

      const task = cron.schedule(schedule, async () => {
        try {
          logger.info(`Executing scheduled backup: ${name} for user ${userId}`);
          
          this.emit('backup-started', {
            backupId: id,
            userId,
            name,
            timestamp: new Date()
          });

          // Create backup
          const backup = await backupService.createBackup(userId, {
            name: `${name} - ${new Date().toISOString()}`,
            files,
            compression
          });

          this.emit('backup-completed', {
            backupId: id,
            userId,
            name,
            actualBackupId: backup.id,
            timestamp: new Date()
          });

          // Clean up old backups based on retention policy
          await this.cleanupOldBackups(userId, retention);

        } catch (error) {
          logger.error(`Scheduled backup error for ${name}:`, error);
          
          this.emit('backup-failed', {
            backupId: id,
            userId,
            name,
            error: error.message,
            timestamp: new Date()
          });
        }
      }, {
        scheduled: true,
        timezone: 'UTC'
      });

      this.scheduledTasks.set(id, task);
      
      logger.info(`Scheduled backup: ${name} with schedule: ${schedule}`);
      
      return {
        success: true,
        message: `Backup scheduled successfully`,
        schedule
      };
    } catch (error) {
      logger.error('Schedule backup error:', error);
      throw error;
    }
  }

  unscheduleBackup(backupId) {
    try {
      if (!this.scheduledTasks.has(backupId)) {
        throw new Error(`Backup task ${backupId} not found`);
      }

      const task = this.scheduledTasks.get(backupId);
      task.stop();
      this.scheduledTasks.delete(backupId);

      logger.info(`Unscheduled backup: ${backupId}`);
      
      return {
        success: true,
        message: `Backup unscheduled successfully`
      };
    } catch (error) {
      logger.error('Unschedule backup error:', error);
      throw error;
    }
  }

  updateSchedule(backupId, newSchedule) {
    try {
      if (!this.scheduledTasks.has(backupId)) {
        throw new Error(`Backup task ${backupId} not found`);
      }

      // Validate new cron expression
      if (!cron.validate(newSchedule)) {
        throw new Error(`Invalid cron expression: ${newSchedule}`);
      }

      // This would typically update the database and reschedule
      // For now, we'll just emit an event
      this.emit('schedule-updated', {
        backupId,
        newSchedule,
        timestamp: new Date()
      });

      logger.info(`Updated schedule for backup ${backupId}: ${newSchedule}`);
      
      return {
        success: true,
        message: `Schedule updated successfully`,
        newSchedule
      };
    } catch (error) {
      logger.error('Update schedule error:', error);
      throw error;
    }
  }

  getScheduledBackups() {
    try {
      const scheduled = [];
      
      for (const [backupId, task] of this.scheduledTasks.entries()) {
        scheduled.push({
          backupId,
          running: task.running,
          scheduled: task.scheduled
        });
      }

      return scheduled;
    } catch (error) {
      logger.error('Get scheduled backups error:', error);
      return [];
    }
  }

  getBackupStatus(backupId) {
    try {
      if (!this.scheduledTasks.has(backupId)) {
        return {
          scheduled: false,
          running: false,
          status: 'not_found'
        };
      }

      const task = this.scheduledTasks.get(backupId);
      
      return {
        scheduled: task.scheduled,
        running: task.running,
        status: task.running ? 'running' : 'scheduled'
      };
    } catch (error) {
      logger.error('Get backup status error:', error);
      return {
        scheduled: false,
        running: false,
        status: 'error'
      };
    }
  }

  async runBackupNow(backupConfig) {
    try {
      const { userId, name, files, compression } = backupConfig;
      
      logger.info(`Running immediate backup: ${name} for user ${userId}`);
      
      this.emit('immediate-backup-started', {
        userId,
        name,
        timestamp: new Date()
      });

      const backup = await backupService.createBackup(userId, {
        name: `${name} - Immediate - ${new Date().toISOString()}`,
        files,
        compression
      });

      this.emit('immediate-backup-completed', {
        userId,
        name,
        backupId: backup.id,
        timestamp: new Date()
      });

      return backup;
    } catch (error) {
      logger.error('Run immediate backup error:', error);
      
      this.emit('immediate-backup-failed', {
        userId,
        name,
        error: error.message,
        timestamp: new Date()
      });
      
      throw error;
    }
  }

  async cleanupOldBackups(userId, retentionDays) {
    try {
      if (!retentionDays || retentionDays <= 0) {
        return;
      }

      logger.info(`Cleaning up old backups for user ${userId} (retention: ${retentionDays} days)`);
      
      const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
      
      // This would typically call the backup service to clean up old backups
      const cleanedUp = await backupService.cleanupOldBackups(userId, retentionDays);
      
      this.emit('cleanup-completed', {
        userId,
        retentionDays,
        cutoffDate,
        cleanedUpCount: cleanedUp,
        timestamp: new Date()
      });

      logger.info(`Cleaned up ${cleanedUp} old backups for user ${userId}`);
      
      return cleanedUp;
    } catch (error) {
      logger.error('Cleanup old backups error:', error);
      throw error;
    }
  }

  validateCronExpression(cronExpression) {
    try {
      return cron.validate(cronExpression);
    } catch (error) {
      return false;
    }
  }

  getNextRunTimes(cronExpression, count = 5) {
    try {
      if (!this.validateCronExpression(cronExpression)) {
        throw new Error('Invalid cron expression');
      }

      const task = cron.schedule(cronExpression, () => {}, { scheduled: false });
      const nextRuns = [];
      
      // This is a simplified implementation
      // In a real implementation, you'd use a proper cron parser
      const now = new Date();
      for (let i = 0; i < count; i++) {
        const nextRun = new Date(now.getTime() + (i + 1) * 24 * 60 * 60 * 1000); // Simplified
        nextRuns.push(nextRun);
      }

      return nextRuns;
    } catch (error) {
      logger.error('Get next run times error:', error);
      return [];
    }
  }

  getSchedulerStats() {
    try {
      return {
        isRunning: this.isRunning,
        scheduledTasks: this.scheduledTasks.size,
        uptime: this.isRunning ? process.uptime() : 0
      };
    } catch (error) {
      logger.error('Get scheduler stats error:', error);
      return {
        isRunning: false,
        scheduledTasks: 0,
        uptime: 0
      };
    }
  }

  // Predefined backup schedules
  getCommonSchedules() {
    return [
      { name: 'Hourly', expression: '0 * * * *', description: 'Every hour at minute 0' },
      { name: 'Daily', expression: '0 2 * * *', description: 'Every day at 2 AM' },
      { name: 'Weekly', expression: '0 2 * * 0', description: 'Every Sunday at 2 AM' },
      { name: 'Monthly', expression: '0 2 1 * *', description: 'On the 1st of every month at 2 AM' },
      { name: 'Weekdays', expression: '0 2 * * 1-5', description: 'Monday to Friday at 2 AM' },
      { name: 'Weekends', expression: '0 2 * * 6,0', description: 'Saturday and Sunday at 2 AM' }
    ];
  }

  async testBackupSchedule(backupConfig) {
    try {
      const { userId, name, files, compression } = backupConfig;
      
      logger.info(`Testing backup schedule: ${name} for user ${userId}`);
      
      // Create a test backup with a small subset of files
      const testFiles = files ? files.slice(0, 1) : [];
      
      const testBackup = await backupService.createBackup(userId, {
        name: `TEST - ${name}`,
        files: testFiles,
        compression
      });

      // Clean up test backup after creation
      setTimeout(async () => {
        try {
          await backupService.deleteBackup(testBackup.id, userId);
          logger.info(`Cleaned up test backup: ${testBackup.id}`);
        } catch (error) {
          logger.error('Cleanup test backup error:', error);
        }
      }, 60000); // Clean up after 1 minute

      return {
        success: true,
        testBackupId: testBackup.id,
        message: 'Test backup created successfully'
      };
    } catch (error) {
      logger.error('Test backup schedule error:', error);
      throw error;
    }
  }
}

module.exports = new BackupScheduler();
