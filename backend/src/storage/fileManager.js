const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const mime = require('mime-types');
const logger = require('../utils/logger');

class FileManager {
  constructor() {
    this.basePath = process.env.STORAGE_PATH || './storage';
    this.ensureBaseDirectory();
  }

  async ensureBaseDirectory() {
    try {
      await fs.ensureDir(this.basePath);
    } catch (error) {
      logger.error('Failed to create base storage directory:', error);
    }
  }

  async saveFile(file, userId, folderPath = '') {
    try {
      // Create user directory
      const userPath = path.join(this.basePath, userId.toString());
      await fs.ensureDir(userPath);

      // Create folder path if provided
      if (folderPath) {
        const fullPath = path.join(userPath, folderPath);
        await fs.ensureDir(fullPath);
      }

      // Generate unique filename
      const fileHash = crypto.createHash('md5').update(file.originalname + Date.now()).digest('hex');
      const extension = path.extname(file.originalname);
      const uniqueFilename = `${fileHash}${extension}`;
      const filePath = path.join(userPath, folderPath, uniqueFilename);

      // Move file to storage
      await fs.move(file.path, filePath);

      // Calculate file hash for deduplication
      const fileBuffer = await fs.readFile(filePath);
      const fileHash256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

      return {
        filename: uniqueFilename,
        path: filePath,
        hash: fileHash256,
        size: fileBuffer.length,
        mimeType: file.mimetype || mime.lookup(filePath)
      };
    } catch (error) {
      logger.error('Save file error:', error);
      throw error;
    }
  }

  async getFile(filePath) {
    try {
      if (!await fs.pathExists(filePath)) {
        throw new Error('File not found');
      }

      const stats = await fs.stat(filePath);
      const stream = fs.createReadStream(filePath);

      return {
        stream,
        size: stats.size,
        modified: stats.mtime,
        created: stats.birthtime
      };
    } catch (error) {
      logger.error('Get file error:', error);
      throw error;
    }
  }

  async deleteFile(filePath) {
    try {
      if (await fs.pathExists(filePath)) {
        await fs.remove(filePath);
        return true;
      }
      return false;
    } catch (error) {
      logger.error('Delete file error:', error);
      throw error;
    }
  }

  async moveFile(oldPath, newPath) {
    try {
      // Ensure destination directory exists
      const destDir = path.dirname(newPath);
      await fs.ensureDir(destDir);

      await fs.move(oldPath, newPath);
      return true;
    } catch (error) {
      logger.error('Move file error:', error);
      throw error;
    }
  }

  async copyFile(sourcePath, destPath) {
    try {
      // Ensure destination directory exists
      const destDir = path.dirname(destPath);
      await fs.ensureDir(destDir);

      await fs.copy(sourcePath, destPath);
      return true;
    } catch (error) {
      logger.error('Copy file error:', error);
      throw error;
    }
  }

  async createDirectory(dirPath) {
    try {
      await fs.ensureDir(dirPath);
      return true;
    } catch (error) {
      logger.error('Create directory error:', error);
      throw error;
    }
  }

  async listDirectory(dirPath, options = {}) {
    try {
      if (!await fs.pathExists(dirPath)) {
        return [];
      }

      const items = await fs.readdir(dirPath);
      const { includeHidden = false, sortBy = 'name', sortOrder = 'asc' } = options;

      let fileList = [];

      for (const item of items) {
        if (!includeHidden && item.startsWith('.')) {
          continue;
        }

        const itemPath = path.join(dirPath, item);
        const stats = await fs.stat(itemPath);

        fileList.push({
          name: item,
          path: itemPath,
          isDirectory: stats.isDirectory(),
          size: stats.size,
          modified: stats.mtime,
          created: stats.birthtime
        });
      }

      // Sort files
      fileList.sort((a, b) => {
        let comparison = 0;
        
        switch (sortBy) {
          case 'name':
            comparison = a.name.localeCompare(b.name);
            break;
          case 'size':
            comparison = a.size - b.size;
            break;
          case 'modified':
            comparison = new Date(a.modified) - new Date(b.modified);
            break;
          case 'type':
            comparison = a.isDirectory === b.isDirectory ? 0 : a.isDirectory ? -1 : 1;
            break;
          default:
            comparison = a.name.localeCompare(b.name);
        }

        return sortOrder === 'desc' ? -comparison : comparison;
      });

      return fileList;
    } catch (error) {
      logger.error('List directory error:', error);
      throw error;
    }
  }

  async getDirectorySize(dirPath) {
    try {
      if (!await fs.pathExists(dirPath)) {
        return 0;
      }

      let totalSize = 0;
      const items = await fs.readdir(dirPath);

      for (const item of items) {
        const itemPath = path.join(dirPath, item);
        const stats = await fs.stat(itemPath);

        if (stats.isDirectory()) {
          totalSize += await this.getDirectorySize(itemPath);
        } else {
          totalSize += stats.size;
        }
      }

      return totalSize;
    } catch (error) {
      logger.error('Get directory size error:', error);
      throw error;
    }
  }

  async findDuplicates(userId) {
    try {
      const userPath = path.join(this.basePath, userId.toString());
      const hashMap = new Map();
      const duplicates = [];

      if (!await fs.pathExists(userPath)) {
        return duplicates;
      }

      const scanDirectory = async (dirPath) => {
        const items = await fs.readdir(dirPath);

        for (const item of items) {
          const itemPath = path.join(dirPath, item);
          const stats = await fs.stat(itemPath);

          if (stats.isDirectory()) {
            await scanDirectory(itemPath);
          } else {
            const fileBuffer = await fs.readFile(itemPath);
            const fileHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

            if (hashMap.has(fileHash)) {
              duplicates.push({
                hash: fileHash,
                files: [hashMap.get(fileHash), itemPath],
                size: stats.size
              });
            } else {
              hashMap.set(fileHash, itemPath);
            }
          }
        }
      };

      await scanDirectory(userPath);
      return duplicates;
    } catch (error) {
      logger.error('Find duplicates error:', error);
      throw error;
    }
  }

  async optimizeStorage(userId) {
    try {
      const userPath = path.join(this.basePath, userId.toString());
      const optimizations = [];

      if (!await fs.pathExists(userPath)) {
        return optimizations;
      }

      // Find empty directories
      const emptyDirs = await this.findEmptyDirectories(userPath);
      if (emptyDirs.length > 0) {
        optimizations.push({
          type: 'empty_directories',
          count: emptyDirs.length,
          paths: emptyDirs
        });
      }

      // Find duplicate files
      const duplicates = await this.findDuplicates(userId);
      if (duplicates.length > 0) {
        optimizations.push({
          type: 'duplicates',
          count: duplicates.length,
          duplicates
        });
      }

      return optimizations;
    } catch (error) {
      logger.error('Optimize storage error:', error);
      throw error;
    }
  }

  async findEmptyDirectories(dirPath) {
    try {
      const emptyDirs = [];
      const items = await fs.readdir(dirPath);

      if (items.length === 0) {
        emptyDirs.push(dirPath);
      } else {
        for (const item of items) {
          const itemPath = path.join(dirPath, item);
          const stats = await fs.stat(itemPath);

          if (stats.isDirectory()) {
            const subEmptyDirs = await this.findEmptyDirectories(itemPath);
            emptyDirs.push(...subEmptyDirs);
          }
        }
      }

      return emptyDirs;
    } catch (error) {
      logger.error('Find empty directories error:', error);
      throw error;
    }
  }

  async getStorageInfo(userId) {
    try {
      const userPath = path.join(this.basePath, userId.toString());
      
      if (!await fs.pathExists(userPath)) {
        return {
          totalSize: 0,
          fileCount: 0,
          directoryCount: 0
        };
      }

      let totalSize = 0;
      let fileCount = 0;
      let directoryCount = 0;

      const scanDirectory = async (dirPath) => {
        const items = await fs.readdir(dirPath);

        for (const item of items) {
          const itemPath = path.join(dirPath, item);
          const stats = await fs.stat(itemPath);

          if (stats.isDirectory()) {
            directoryCount++;
            await scanDirectory(itemPath);
          } else {
            fileCount++;
            totalSize += stats.size;
          }
        }
      };

      await scanDirectory(userPath);

      return {
        totalSize,
        fileCount,
        directoryCount
      };
    } catch (error) {
      logger.error('Get storage info error:', error);
      throw error;
    }
  }

  async validateFile(filePath) {
    try {
      if (!await fs.pathExists(filePath)) {
        return { valid: false, error: 'File not found' };
      }

      const stats = await fs.stat(filePath);
      
      if (!stats.isFile()) {
        return { valid: false, error: 'Path is not a file' };
      }

      // Check if file is readable
      try {
        await fs.access(filePath, fs.constants.R_OK);
      } catch (error) {
        return { valid: false, error: 'File is not readable' };
      }

      return { valid: true, stats };
    } catch (error) {
      logger.error('Validate file error:', error);
      return { valid: false, error: error.message };
    }
  }
}

module.exports = new FileManager();
