const { v4: uuidv4 } = require('uuid');
const File = require('../models/File');
const logger = require('../utils/logger');
const { emitToUser } = require('../utils/socket');

class ShareService {
  constructor() {
    this.shareTokens = new Map(); // In-memory storage for demo
    this.defaultExpirationHours = 24;
  }

  async generateShareLink(fileId, userId, options = {}) {
    try {
      const { expirationHours = this.defaultExpirationHours, password = null } = options;
      
      // Verify file ownership
      const file = await File.findById(fileId);
      if (!file || file.userId !== userId) {
        throw new Error('File not found or access denied');
      }

      // Generate unique share token
      const shareToken = uuidv4();
      const expiresAt = new Date(Date.now() + expirationHours * 60 * 60 * 1000);

      // Store share information
      const shareData = {
        fileId,
        userId,
        shareToken,
        expiresAt,
        password,
        downloadCount: 0,
        maxDownloads: null, // Unlimited downloads by default
        createdAt: new Date()
      };

      // Store in memory (in production, use database)
      this.shareTokens.set(shareToken, shareData);

      // Update file record with share token
      await File.update(fileId, {
        shareToken,
        shareExpires: expiresAt
      });

      // Log sharing activity
      const activityLogService = require('./activityLogService');
      await activityLogService.logFileShare(userId, file.name, shareToken, ['read']);

      // Emit real-time update
      emitToUser(userId, 'file-shared', {
        file,
        shareToken,
        expiresAt,
        timestamp: new Date()
      });

      return {
        shareToken,
        shareUrl: `${process.env.FRONTEND_URL}/shared/${shareToken}`,
        expiresAt,
        password: !!password
      };
    } catch (error) {
      logger.error('Generate share link error:', error);
      throw error;
    }
  }

  async getSharedFile(shareToken, password = null) {
    try {
      const shareData = this.shareTokens.get(shareToken);
      
      if (!shareData) {
        throw new Error('Invalid share link');
      }

      // Check expiration
      if (shareData.expiresAt && shareData.expiresAt < new Date()) {
        this.shareTokens.delete(shareToken);
        throw new Error('Share link has expired');
      }

      // Check password if required
      if (shareData.password && shareData.password !== password) {
        throw new Error('Invalid password');
      }

      // Check download limits
      if (shareData.maxDownloads && shareData.downloadCount >= shareData.maxDownloads) {
        throw new Error('Download limit exceeded');
      }

      // Get file information
      const file = await File.findById(shareData.fileId);
      if (!file) {
        throw new Error('File not found');
      }

      // Increment download count
      shareData.downloadCount++;
      this.shareTokens.set(shareToken, shareData);

      return {
        file: {
          id: file.id,
          name: file.name,
          filename: file.filename,
          size: file.size,
          mimeType: file.mimeType,
          createdAt: file.createdAt
        },
        shareInfo: {
          downloadCount: shareData.downloadCount,
          maxDownloads: shareData.maxDownloads,
          expiresAt: shareData.expiresAt
        }
      };
    } catch (error) {
      logger.error('Get shared file error:', error);
      throw error;
    }
  }

  async revokeShareLink(fileId, userId) {
    try {
      // Verify file ownership
      const file = await File.findById(fileId);
      if (!file || file.userId !== userId) {
        throw new Error('File not found or access denied');
      }

      // Find and remove share token
      let removed = false;
      for (const [token, shareData] of this.shareTokens.entries()) {
        if (shareData.fileId === fileId && shareData.userId === userId) {
          this.shareTokens.delete(token);
          removed = true;
        }
      }

      // Update file record
      await File.update(fileId, {
        shareToken: null,
        shareExpires: null
      });

      // Emit real-time update
      emitToUser(userId, 'share-revoked', {
        fileId,
        timestamp: new Date()
      });

      return removed;
    } catch (error) {
      logger.error('Revoke share link error:', error);
      throw error;
    }
  }

  async getUserSharedFiles(userId) {
    try {
      const sharedFiles = [];
      
      for (const [token, shareData] of this.shareTokens.entries()) {
        if (shareData.userId === userId) {
          const file = await File.findById(shareData.fileId);
          if (file) {
            sharedFiles.push({
              file,
              shareToken: token,
              expiresAt: shareData.expiresAt,
              downloadCount: shareData.downloadCount,
              maxDownloads: shareData.maxDownloads,
              hasPassword: !!shareData.password,
              createdAt: shareData.createdAt
            });
          }
        }
      }

      return sharedFiles;
    } catch (error) {
      logger.error('Get user shared files error:', error);
      throw error;
    }
  }

  async updateShareSettings(shareToken, userId, settings = {}) {
    try {
      const shareData = this.shareTokens.get(shareToken);
      
      if (!shareData || shareData.userId !== userId) {
        throw new Error('Share link not found or access denied');
      }

      // Update settings
      const { expirationHours, maxDownloads, password } = settings;
      
      if (expirationHours !== undefined) {
        shareData.expiresAt = new Date(Date.now() + expirationHours * 60 * 60 * 1000);
      }
      
      if (maxDownloads !== undefined) {
        shareData.maxDownloads = maxDownloads;
      }
      
      if (password !== undefined) {
        shareData.password = password;
      }

      // Update file record if expiration changed
      if (expirationHours !== undefined) {
        await File.update(shareData.fileId, {
          shareExpires: shareData.expiresAt
        });
      }

      // Save updated share data
      this.shareTokens.set(shareToken, shareData);

      return {
        shareToken,
        expiresAt: shareData.expiresAt,
        maxDownloads: shareData.maxDownloads,
        hasPassword: !!shareData.password
      };
    } catch (error) {
      logger.error('Update share settings error:', error);
      throw error;
    }
  }

  // Cleanup expired shares (run periodically)
  async cleanupExpiredShares() {
    try {
      const now = new Date();
      let cleanedCount = 0;

      for (const [token, shareData] of this.shareTokens.entries()) {
        if (shareData.expiresAt && shareData.expiresAt < now) {
          this.shareTokens.delete(token);
          cleanedCount++;
          
          // Update file record
          await File.update(shareData.fileId, {
            shareToken: null,
            shareExpires: null
          });
        }
      }

      if (cleanedCount > 0) {
        logger.info(`Cleaned up ${cleanedCount} expired share links`);
      }

      return cleanedCount;
    } catch (error) {
      logger.error('Cleanup expired shares error:', error);
      throw error;
    }
  }
}

module.exports = new ShareService();
