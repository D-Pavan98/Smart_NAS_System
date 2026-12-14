const fs = require('fs-extra');
const path = require('path');
const mime = require('mime-types');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const File = require('../models/File');
const Folder = require('../models/Folder');
const logger = require('../utils/logger');
const { emitToUser } = require('../utils/socket');

class FileService {
  constructor() {
    this.uploadPath = process.env.UPLOAD_PATH || './uploads';
    this.ensureUploadDirectory();
  }

  async ensureUploadDirectory() {
    try {
      await fs.ensureDir(this.uploadPath);
    } catch (error) {
      logger.error('Failed to create upload directory:', error);
    }
  }

  async generateFileHash(filePath) {
    try {
      const fileBuffer = await fs.readFile(filePath);
      return crypto.createHash('sha256').update(fileBuffer).digest('hex');
    } catch (error) {
      logger.error('Error generating file hash:', error);
      throw error;
    }
  }

  async checkDuplicate(hash) {
    try {
      const existingFile = await File.findByHash(hash);
      return existingFile;
    } catch (error) {
      logger.error('Error checking duplicate:', error);
      return null;
    }
  }

  async uploadFile(file, userId, folderId = null, tags = []) {
    try {
      // Generate hash of the uploaded file
      const tempPath = file.path;
      const fileHash = await this.generateFileHash(tempPath);
      
      // Check for duplicate
      const existingFile = await this.checkDuplicate(fileHash);
      
      let filePath, fileRecord;
      
      if (existingFile) {
        // File is a duplicate - don't store again, just create reference
        logger.info(`Duplicate file detected: ${file.originalname} (hash: ${fileHash})`);
        
        // Remove temporary file
        await fs.remove(tempPath);
        
        // Create new file record referencing the existing file
        fileRecord = await File.create({
          name: file.originalname,
          filename: existingFile.filename, // Use the same filename
          path: existingFile.path, // Reference the same path
          size: existingFile.size,
          mimeType: file.mimetype,
          userId,
          folderId,
          hash: fileHash,
          tags: Array.isArray(tags) ? tags : [tags].filter(Boolean),
          isDuplicate: true,
          originalFileId: existingFile.id
        });
      } else {
        // New file - store it
        const uniqueFilename = `${uuidv4()}-${file.originalname}`;
        filePath = path.join(this.uploadPath, uniqueFilename);

        // Save file to disk
        await fs.move(tempPath, filePath);

        // Get file stats
        const stats = await fs.stat(filePath);

        // Save file record to database
        fileRecord = await File.create({
          name: file.originalname,
          filename: uniqueFilename,
          path: filePath,
          size: stats.size,
          mimeType: file.mimetype,
          userId,
          folderId,
          hash: fileHash,
          tags: Array.isArray(tags) ? tags : [tags].filter(Boolean),
          isDuplicate: false
        });
      }

      // Emit real-time update
      emitToUser(userId, 'file-uploaded', {
        file: fileRecord,
        timestamp: new Date(),
        isDuplicate: !!existingFile
      });

      // Create automatic backup
      if (!existingFile) {
        const backupService = require('./backupService');
        await backupService.createAutoBackup(fileRecord.id, userId);
      }

      return fileRecord;
    } catch (error) {
      logger.error('File upload service error:', error);
      throw error;
    }
  }

  async getFiles(userId, options = {}) {
    try {
      const { page, limit, search, type, sortBy, sortOrder } = options;

      const filters = { userId };
      if (search) {
        filters.search = search;
      }
      if (type) {
        filters.mimeType = type;
      }

      const files = await File.findAll(filters, {
        page,
        limit,
        sortBy,
        sortOrder,
        include: ['folder']
      });

      return files;
    } catch (error) {
      logger.error('Get files service error:', error);
      throw error;
    }
  }

  async getFile(id, userId) {
    try {
      const file = await File.findById(id, { include: ['folder'] });
      
      if (!file || file.userId !== userId) {
        throw new Error('File not found');
      }

      return file;
    } catch (error) {
      logger.error('Get file service error:', error);
      throw error;
    }
  }

  async downloadFile(id, userId) {
    try {
      const file = await this.getFile(id, userId);

      if (!await fs.pathExists(file.path)) {
        throw new Error('File not found on disk');
      }

      const stream = fs.createReadStream(file.path);

      return {
        stream,
        filename: file.name,
        mimeType: file.mimeType
      };
    } catch (error) {
      logger.error('Download file service error:', error);
      throw error;
    }
  }

  async updateFile(id, userId, updates) {
    try {
      const file = await File.findById(id);
      
      if (!file || file.userId !== userId) {
        throw new Error('File not found');
      }

      const updatedFile = await File.update(id, updates);

      // Emit real-time update
      emitToUser(userId, 'file-updated', {
        file: updatedFile,
        timestamp: new Date()
      });

      return updatedFile;
    } catch (error) {
      logger.error('Update file service error:', error);
      throw error;
    }
  }

  async deleteFile(id, userId) {
    try {
      const file = await File.findById(id);
      
      if (!file || file.userId !== userId) {
        throw new Error('File not found');
      }

      // Delete from disk
      if (await fs.pathExists(file.path)) {
        await fs.remove(file.path);
      }

      // Delete from database
      await File.delete(id);

      // Emit real-time update
      emitToUser(userId, 'file-deleted', {
        fileId: id,
        timestamp: new Date()
      });

      return true;
    } catch (error) {
      logger.error('Delete file service error:', error);
      throw error;
    }
  }

  async createFolder(name, userId, parentId = null) {
    try {
      const folder = await Folder.create({
        name,
        userId,
        parentId
      });

      // Emit real-time update
      emitToUser(userId, 'folder-created', {
        folder,
        timestamp: new Date()
      });

      return folder;
    } catch (error) {
      logger.error('Create folder service error:', error);
      throw error;
    }
  }

  async getFolders(userId, parentId = null) {
    try {
      const folders = await Folder.findAll({
        userId,
        parentId
      }, {
        include: ['parent', 'children']
      });

      return folders;
    } catch (error) {
      logger.error('Get folders service error:', error);
      throw error;
    }
  }

  async shareFile(id, userId, options = {}) {
    try {
      const file = await File.findById(id);
      
      if (!file || file.userId !== userId) {
        throw new Error('File not found');
      }

      const { permissions = ['read'], expiresAt } = options;
      
      const shareToken = uuidv4();
      const shareData = {
        fileId: id,
        token: shareToken,
        permissions,
        expiresAt,
        createdBy: userId
      };

      // Save share information
      await File.createShare(shareData);

      return {
        shareToken,
        shareUrl: `${process.env.FRONTEND_URL}/shared/${shareToken}`,
        permissions,
        expiresAt
      };
    } catch (error) {
      logger.error('Share file service error:', error);
      throw error;
    }
  }

  async getSharedFile(token) {
    try {
      const share = await File.findByShareToken(token);
      
      if (!share || (share.expiresAt && share.expiresAt < new Date())) {
        throw new Error('Invalid or expired share link');
      }

      const file = await File.findById(share.fileId);
      return { file, permissions: share.permissions };
    } catch (error) {
      logger.error('Get shared file service error:', error);
      throw error;
    }
  }

  async getFileStats(userId) {
    try {
      const stats = await File.getStats(userId);
      return stats;
    } catch (error) {
      logger.error('Get file stats service error:', error);
      throw error;
    }
  }
}

module.exports = new FileService();
