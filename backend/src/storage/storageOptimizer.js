const fs = require('fs-extra');
const path = require('path');
const logger = require('../utils/logger');
const fileManager = require('./fileManager');

class StorageOptimizer {
  constructor() {
    this.optimizationStrategies = [
      'duplicate_removal',
      'empty_directory_cleanup',
      'temp_file_cleanup',
      'compression_suggestions',
      'unused_file_identification'
    ];
  }

  async optimize(userId, options = {}) {
    try {
      const { strategies = this.optimizationStrategies, dryRun = true } = options;
      const results = {
        totalSpaceSaved: 0,
        optimizations: [],
        errors: []
      };

      for (const strategy of strategies) {
        try {
          const strategyResult = await this.executeStrategy(strategy, userId, dryRun);
          results.optimizations.push(strategyResult);
          results.totalSpaceSaved += strategyResult.spaceSaved || 0;
        } catch (error) {
          logger.error(`Optimization strategy ${strategy} failed:`, error);
          results.errors.push({
            strategy,
            error: error.message
          });
        }
      }

      return results;
    } catch (error) {
      logger.error('Storage optimization error:', error);
      throw error;
    }
  }

  async executeStrategy(strategy, userId, dryRun) {
    switch (strategy) {
      case 'duplicate_removal':
        return await this.removeDuplicates(userId, dryRun);
      case 'empty_directory_cleanup':
        return await this.cleanupEmptyDirectories(userId, dryRun);
      case 'temp_file_cleanup':
        return await this.cleanupTempFiles(userId, dryRun);
      case 'compression_suggestions':
        return await this.suggestCompression(userId);
      case 'unused_file_identification':
        return await this.identifyUnusedFiles(userId);
      default:
        throw new Error(`Unknown optimization strategy: ${strategy}`);
    }
  }

  async removeDuplicates(userId, dryRun = true) {
    try {
      const duplicates = await fileManager.findDuplicates(userId);
      let spaceSaved = 0;
      const actions = [];

      for (const duplicate of duplicates) {
        if (duplicate.files.length > 1) {
          // Keep the first file, remove the rest
          const filesToRemove = duplicate.files.slice(1);
          
          for (const filePath of filesToRemove) {
            const stats = await fs.stat(filePath);
            spaceSaved += stats.size;
            
            actions.push({
              type: 'delete_duplicate',
              path: filePath,
              size: stats.size,
              keepFile: duplicate.files[0]
            });

            if (!dryRun) {
              await fs.remove(filePath);
            }
          }
        }
      }

      return {
        strategy: 'duplicate_removal',
        spaceSaved,
        actions,
        duplicatesFound: duplicates.length
      };
    } catch (error) {
      logger.error('Remove duplicates error:', error);
      throw error;
    }
  }

  async cleanupEmptyDirectories(userId, dryRun = true) {
    try {
      const userPath = path.join(process.env.STORAGE_PATH || './storage', userId.toString());
      const emptyDirs = await fileManager.findEmptyDirectories(userPath);
      const actions = [];

      for (const dirPath of emptyDirs) {
        actions.push({
          type: 'remove_empty_directory',
          path: dirPath
        });

        if (!dryRun) {
          await fs.rmdir(dirPath);
        }
      }

      return {
        strategy: 'empty_directory_cleanup',
        spaceSaved: 0, // Directories don't take significant space
        actions,
        directoriesRemoved: emptyDirs.length
      };
    } catch (error) {
      logger.error('Cleanup empty directories error:', error);
      throw error;
    }
  }

  async cleanupTempFiles(userId, dryRun = true) {
    try {
      const userPath = path.join(process.env.STORAGE_PATH || './storage', userId.toString());
      const tempPatterns = [
        '*.tmp',
        '*.temp',
        '*.bak',
        '*~',
        '.DS_Store',
        'Thumbs.db'
      ];

      let spaceSaved = 0;
      const actions = [];

      for (const pattern of tempPatterns) {
        const files = await this.findFilesByPattern(userPath, pattern);
        
        for (const filePath of files) {
          const stats = await fs.stat(filePath);
          spaceSaved += stats.size;
          
          actions.push({
            type: 'remove_temp_file',
            path: filePath,
            size: stats.size,
            pattern
          });

          if (!dryRun) {
            await fs.remove(filePath);
          }
        }
      }

      return {
        strategy: 'temp_file_cleanup',
        spaceSaved,
        actions,
        filesRemoved: actions.length
      };
    } catch (error) {
      logger.error('Cleanup temp files error:', error);
      throw error;
    }
  }

  async suggestCompression(userId) {
    try {
      const userPath = path.join(process.env.STORAGE_PATH || './storage', userId.toString());
      const compressibleTypes = [
        'text/',
        'application/json',
        'application/xml',
        'application/javascript',
        'application/csv'
      ];

      let potentialSavings = 0;
      const suggestions = [];

      const scanForCompressibleFiles = async (dirPath) => {
        const items = await fs.readdir(dirPath);

        for (const item of items) {
          const itemPath = path.join(dirPath, item);
          const stats = await fs.stat(itemPath);

          if (stats.isDirectory()) {
            await scanForCompressibleFiles(itemPath);
          } else {
            const mimeType = await this.getMimeType(itemPath);
            
            if (compressibleTypes.some(type => mimeType.startsWith(type))) {
              // Estimate compression savings (typically 50-70% for text files)
              const estimatedSavings = stats.size * 0.6;
              potentialSavings += estimatedSavings;
              
              suggestions.push({
                type: 'compress_file',
                path: itemPath,
                currentSize: stats.size,
                estimatedSavings,
                mimeType
              });
            }
          }
        }
      };

      await scanForCompressibleFiles(userPath);

      return {
        strategy: 'compression_suggestions',
        spaceSaved: 0, // These are suggestions, not actual savings
        potentialSavings,
        actions: suggestions,
        filesSuggested: suggestions.length
      };
    } catch (error) {
      logger.error('Suggest compression error:', error);
      throw error;
    }
  }

  async identifyUnusedFiles(userId) {
    try {
      // This would typically integrate with a file access tracking system
      // For now, we'll identify files older than 1 year that haven't been accessed
      const userPath = path.join(process.env.STORAGE_PATH || './storage', userId.toString());
      const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
      
      let totalSize = 0;
      const unusedFiles = [];

      const scanForUnusedFiles = async (dirPath) => {
        const items = await fs.readdir(dirPath);

        for (const item of items) {
          const itemPath = path.join(dirPath, item);
          const stats = await fs.stat(itemPath);

          if (stats.isDirectory()) {
            await scanForUnusedFiles(itemPath);
          } else {
            // Check if file hasn't been accessed in over a year
            if (stats.atime < oneYearAgo) {
              totalSize += stats.size;
              unusedFiles.push({
                path: itemPath,
                size: stats.size,
                lastAccessed: stats.atime,
                created: stats.birthtime,
                daysSinceAccess: Math.floor((Date.now() - stats.atime) / (1000 * 60 * 60 * 24))
              });
            }
          }
        }
      };

      await scanForUnusedFiles(userPath);

      return {
        strategy: 'unused_file_identification',
        spaceSaved: 0, // These are suggestions, not actual savings
        potentialSavings: totalSize,
        actions: unusedFiles,
        filesIdentified: unusedFiles.length
      };
    } catch (error) {
      logger.error('Identify unused files error:', error);
      throw error;
    }
  }

  async findFilesByPattern(dirPath, pattern) {
    try {
      const files = [];
      const items = await fs.readdir(dirPath);

      for (const item of items) {
        const itemPath = path.join(dirPath, item);
        const stats = await fs.stat(itemPath);

        if (stats.isDirectory()) {
          files.push(...await this.findFilesByPattern(itemPath, pattern));
        } else {
          if (this.matchesPattern(item, pattern)) {
            files.push(itemPath);
          }
        }
      }

      return files;
    } catch (error) {
      logger.error('Find files by pattern error:', error);
      return [];
    }
  }

  matchesPattern(filename, pattern) {
    // Simple pattern matching (supports * wildcards)
    const regexPattern = pattern
      .replace(/\./g, '\\.')
      .replace(/\*/g, '.*');
    
    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(filename);
  }

  async getMimeType(filePath) {
    try {
      const mime = require('mime-types');
      return mime.lookup(filePath) || 'application/octet-stream';
    } catch (error) {
      return 'application/octet-stream';
    }
  }

  async getOptimizationReport(userId) {
    try {
      const report = await this.optimize(userId, { dryRun: true });
      
      return {
        summary: {
          totalPotentialSavings: report.totalSpaceSaved,
          strategiesAnalyzed: report.optimizations.length,
          errors: report.errors.length
        },
        strategies: report.optimizations,
        errors: report.errors,
        recommendations: this.generateRecommendations(report),
        generatedAt: new Date()
      };
    } catch (error) {
      logger.error('Get optimization report error:', error);
      throw error;
    }
  }

  generateRecommendations(report) {
    const recommendations = [];

    report.optimizations.forEach(optimization => {
      switch (optimization.strategy) {
        case 'duplicate_removal':
          if (optimization.duplicatesFound > 0) {
            recommendations.push({
              priority: 'high',
              action: 'Remove duplicate files',
              description: `Found ${optimization.duplicatesFound} duplicate files taking up ${this.formatBytes(optimization.spaceSaved)}`,
              strategy: optimization.strategy
            });
          }
          break;
        
        case 'temp_file_cleanup':
          if (optimization.filesRemoved > 0) {
            recommendations.push({
              priority: 'medium',
              action: 'Clean up temporary files',
              description: `Found ${optimization.filesRemoved} temporary files taking up ${this.formatBytes(optimization.spaceSaved)}`,
              strategy: optimization.strategy
            });
          }
          break;
        
        case 'compression_suggestions':
          if (optimization.filesSuggested > 0) {
            recommendations.push({
              priority: 'low',
              action: 'Compress text-based files',
              description: `${optimization.filesSuggested} files could be compressed to save ${this.formatBytes(optimization.potentialSavings)}`,
              strategy: optimization.strategy
            });
          }
          break;
        
        case 'unused_file_identification':
          if (optimization.filesIdentified > 0) {
            recommendations.push({
              priority: 'medium',
              action: 'Review unused files',
              description: `${optimization.filesIdentified} files haven't been accessed in over a year (${this.formatBytes(optimization.potentialSavings)})`,
              strategy: optimization.strategy
            });
          }
          break;
      }
    });

    return recommendations.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

module.exports = new StorageOptimizer();
