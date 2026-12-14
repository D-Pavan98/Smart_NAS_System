const File = require('../models/File');
const logger = require('../utils/logger');

class FileImportanceService {
  constructor() {
    this.importanceWeights = {
      accessFrequency: 0.4,
      lastModified: 0.3,
      fileSize: 0.3
    };
  }

  calculateImportanceScore(file) {
    try {
      let score = 0;
      
      // Access frequency score (0-100)
      const accessScore = Math.min(file.downloadCount * 10, 100);
      score += accessScore * this.importanceWeights.accessFrequency;
      
      // Last modified score (more recent = higher score)
      const daysSinceModified = (Date.now() - new Date(file.updatedAt)) / (1000 * 60 * 60 * 24);
      const modifiedScore = Math.max(0, 100 - (daysSinceModified * 2)); // Lose 2 points per day
      score += modifiedScore * this.importanceWeights.lastModified;
      
      // File size score (larger files get slightly higher score)
      const sizeScore = Math.min(Math.log10(file.size + 1) * 10, 100);
      score += sizeScore * this.importanceWeights.fileSize;
      
      return Math.round(score);
    } catch (error) {
      logger.error('Error calculating importance score:', error);
      return 50; // Default medium score
    }
  }

  getImportanceLevel(score) {
    if (score >= 70) return 'High';
    if (score >= 40) return 'Medium';
    return 'Low';
  }

  async updateFileImportance(fileId) {
    try {
      const file = await File.findById(fileId);
      if (!file) {
        throw new Error('File not found');
      }

      const score = this.calculateImportanceScore(file);
      const level = this.getImportanceLevel(score);

      await File.update(fileId, {
        importanceScore: score,
        importanceLevel: level,
        importanceUpdatedAt: new Date()
      });

      return { score, level };
    } catch (error) {
      logger.error('Error updating file importance:', error);
      throw error;
    }
  }

  async updateAllFileImportance(userId) {
    try {
      const files = await File.findAll({ userId });
      const updatePromises = files.map(file => this.updateFileImportance(file.id));
      
      const results = await Promise.all(updatePromises);
      
      return {
        updated: results.length,
        high: results.filter(r => r.level === 'High').length,
        medium: results.filter(r => r.level === 'Medium').length,
        low: results.filter(r => r.level === 'Low').length
      };
    } catch (error) {
      logger.error('Error updating all file importance:', error);
      throw error;
    }
  }

  async getImportantFiles(userId, level = 'High', limit = 10) {
    try {
      const files = await File.findAll({
        userId,
        importanceLevel: level
      }, {
        limit,
        sortBy: 'importanceScore',
        sortOrder: 'desc'
      });

      return files;
    } catch (error) {
      logger.error('Error getting important files:', error);
      throw error;
    }
  }

  async getMostAccessedFiles(userId, limit = 10) {
    try {
      const files = await File.findAll({ userId }, {
        limit,
        sortBy: 'downloadCount',
        sortOrder: 'desc'
      });

      return files;
    } catch (error) {
      logger.error('Error getting most accessed files:', error);
      throw error;
    }
  }

  async getImportanceStats(userId) {
    try {
      const stats = await File.getImportanceStats(userId);
      return stats;
    } catch (error) {
      logger.error('Error getting importance stats:', error);
      throw error;
    }
  }
}

module.exports = new FileImportanceService();
