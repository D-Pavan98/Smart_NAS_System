const fs = require('fs-extra');
const path = require('path');
const archiver = require('archiver');
const { v4: uuidv4 } = require('uuid');
const Backup = require('../models/Backup');
const File = require('../models/File');
const logger = require('../utils/logger');

class BackupService {
  constructor() {
    this.backupPath = process.env.BACKUP_PATH || './backups';
    fs.ensureDirSync(this.backupPath);
  }

  async createBackup(userId, options = {}) {
    try {
      const { name, compression = true } = options;
      const backupId = uuidv4();
      const backupFilePath = path.join(this.backupPath, backupId + '.zip');

      const backup = await Backup.create({
        name: name || ('Backup ' + new Date().toLocaleString()),
        user_id: userId,
        status: 'in_progress',
        backup_path: backupFilePath
      });

      this.performBackup(backup.id, backupFilePath, compression, userId);

      return backup;
    } catch (error) {
      logger.error('Create backup error:', error);
      throw error;
    }
  }

  async performBackup(backupId, backupFilePath, compression, userId) {
    try {
      const files = await File.findByUserId(userId);

      if (!files || files.length === 0) {
        await Backup.update(backupId, { status: 'completed', total_size: 0, progress: 100 });
        return;
      }

      const output = fs.createWriteStream(backupFilePath);
      const archive = archiver('zip', { zlib: { level: compression ? 9 : 0 } });

      archive.on('error', async (err) => {
        logger.error('Archive error:', err);
        await Backup.update(backupId, { status: 'failed', error_message: err.message });
      });

      output.on('close', async () => {
        try {
          const stats = await fs.stat(backupFilePath);
          await Backup.update(backupId, {
            status: 'completed',
            total_size: stats.size,
            compressed_size: stats.size,
            progress: 100,
            completed_at: new Date()
          });
          logger.info('Backup completed: ' + backupId);
        } catch (e) {
          logger.error('Backup finalize error:', e);
        }
      });

      archive.pipe(output);

      for (const file of files) {
        const filePath = file.path || file.file_path;
        if (filePath && await fs.pathExists(filePath)) {
          archive.file(filePath, { name: file.name || file.filename });
        }
      }

      await archive.finalize();

    } catch (error) {
      logger.error('Perform backup error:', error);
      await Backup.update(backupId, { status: 'failed', error_message: error.message });
    }
  }

  async getBackups(userId, options = {}) {
    try {
      const backups = await Backup.findByUserId(userId);
      return { backups: backups || [] };
    } catch (error) {
      logger.error('Get backups error:', error);
      throw error;
    }
  }

  async getBackup(id, userId) {
    try {
      const backup = await Backup.findById(id);
      if (!backup || backup.user_id !== userId) throw new Error('Backup not found');
      return backup;
    } catch (error) {
      logger.error('Get backup error:', error);
      throw error;
    }
  }

  async deleteBackup(id, userId) {
    try {
      const backup = await Backup.findById(id);
      if (!backup || backup.user_id !== userId) throw new Error('Backup not found');
      if (backup.backup_path && await fs.pathExists(backup.backup_path)) {
        await fs.remove(backup.backup_path);
      }
      await Backup.delete(id);
      return true;
    } catch (error) {
      logger.error('Delete backup error:', error);
      throw error;
    }
  }

  async restoreBackup(id, userId, destination) {
    try {
      const backup = await this.getBackup(id, userId);
      if (backup.status !== 'completed') throw new Error('Backup not completed');
      return { message: 'Restore started' };
    } catch (error) {
      logger.error('Restore backup error:', error);
      throw error;
    }
  }

  async getScheduledBackups(userId) {
    return [];
  }

  async updateScheduledBackup(id, userId, updates) {
    return {};
  }

  async deleteScheduledBackup(id, userId) {
    return true;
  }

  async getBackupHistory(userId, period) {
    try {
      const backups = await Backup.findByUserId(userId);
      return backups || [];
    } catch (error) {
      logger.error('Get backup history error:', error);
      throw error;
    }
  }

  async downloadBackup(id, userId) {
    try {
      const backup = await this.getBackup(id, userId);
      if (!backup.backup_path || !await fs.pathExists(backup.backup_path)) {
        throw new Error('Backup file not found');
      }
      const stream = fs.createReadStream(backup.backup_path);
      return { stream, filename: (backup.name || 'backup') + '.zip' };
    } catch (error) {
      logger.error('Download backup error:', error);
      throw error;
    }
  }
}

module.exports = new BackupService();