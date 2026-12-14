const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Activity = require('../models/Activity');
const logger = require('../utils/logger');
const { emitToUser } = require('../utils/socket');

class UserService {
  async getProfile(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Remove sensitive information
      const { password, passwordResetToken, passwordResetExpires, ...profile } = user;

      return profile;
    } catch (error) {
      logger.error('Get profile service error:', error);
      throw error;
    }
  }

  async updateProfile(userId, updates) {
    try {
      const { username, email, preferences } = updates;

      // Check if username is already taken
      if (username) {
        const existingUser = await User.findByUsername(username);
        if (existingUser && existingUser.id !== userId) {
          throw new Error('Username already taken');
        }
      }

      // Check if email is already taken
      if (email) {
        const existingUser = await User.findByEmail(email);
        if (existingUser && existingUser.id !== userId) {
          throw new Error('Email already taken');
        }
      }

      const updatedUser = await User.update(userId, {
        ...(username && { username }),
        ...(email && { email }),
        ...(preferences && { preferences })
      });

      // Remove sensitive information
      const { password, passwordResetToken, passwordResetExpires, ...profile } = updatedUser;

      // Emit real-time update
      emitToUser(userId, 'profile-updated', {
        profile,
        timestamp: new Date()
      });

      return profile;
    } catch (error) {
      logger.error('Update profile service error:', error);
      throw error;
    }
  }

  async changePassword(userId, currentPassword, newPassword) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      // Hash new password
      const saltRounds = 12;
      const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

      // Update password
      await User.updatePassword(userId, hashedNewPassword);

      // Emit real-time update
      emitToUser(userId, 'password-changed', {
        timestamp: new Date()
      });

      return true;
    } catch (error) {
      logger.error('Change password service error:', error);
      throw error;
    }
  }

  async deleteAccount(userId, password) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        throw new Error('Invalid password');
      }

      // Delete user (this should cascade to delete all user data)
      await User.delete(userId);

      return true;
    } catch (error) {
      logger.error('Delete account service error:', error);
      throw error;
    }
  }

  async getUserSettings(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      return {
        preferences: user.preferences || {},
        notifications: user.notifications || {},
        privacy: user.privacy || {},
        storage: {
          quota: user.storageQuota,
          autoCleanup: user.autoCleanup || false
        }
      };
    } catch (error) {
      logger.error('Get user settings service error:', error);
      throw error;
    }
  }

  async updateUserSettings(userId, settings) {
    try {
      const updateData = {};

      if (settings.preferences) {
        updateData.preferences = settings.preferences;
      }

      if (settings.notifications) {
        updateData.notifications = settings.notifications;
      }

      if (settings.privacy) {
        updateData.privacy = settings.privacy;
      }

      if (settings.storage) {
        if (settings.storage.quota !== undefined) {
          updateData.storageQuota = settings.storage.quota;
        }
        if (settings.storage.autoCleanup !== undefined) {
          updateData.autoCleanup = settings.storage.autoCleanup;
        }
      }

      const updatedUser = await User.update(userId, updateData);

      // Emit real-time update
      emitToUser(userId, 'settings-updated', {
        settings: updateData,
        timestamp: new Date()
      });

      return updatedUser;
    } catch (error) {
      logger.error('Update user settings service error:', error);
      throw error;
    }
  }

  async getUserActivity(userId, options = {}) {
    try {
      const { page, limit } = options;

      const activities = await Activity.findByUserId(userId, {
        page,
        limit,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      });

      return activities;
    } catch (error) {
      logger.error('Get user activity service error:', error);
      throw error;
    }
  }

  async logActivity(userId, action, details = {}) {
    try {
      await Activity.create({
        userId,
        action,
        details,
        ipAddress: details.ipAddress,
        userAgent: details.userAgent
      });

      // Emit real-time activity update
      emitToUser(userId, 'new-activity', {
        action,
        details,
        timestamp: new Date()
      });
    } catch (error) {
      logger.error('Log activity service error:', error);
      // Don't throw error for activity logging
    }
  }

  async getUserStats(userId) {
    try {
      const stats = await User.getStats(userId);
      return stats;
    } catch (error) {
      logger.error('Get user stats service error:', error);
      throw error;
    }
  }

  async updateLastLogin(userId) {
    try {
      await User.updateLastLogin(userId);
    } catch (error) {
      logger.error('Update last login service error:', error);
      // Don't throw error for this non-critical operation
    }
  }

  async isUserActive(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        return false;
      }

      // Consider user active if they've logged in within the last 30 days
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      return user.lastLogin > thirtyDaysAgo;
    } catch (error) {
      logger.error('Check user active service error:', error);
      return false;
    }
  }
}

module.exports = new UserService();
