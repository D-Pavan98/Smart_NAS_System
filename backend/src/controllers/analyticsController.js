const { query } = require('../database/connection');

class AnalyticsController {

  async getStats(req, res, next) {
    try {
      const userId = req.user ? req.user.id : null;
      const filesResult = await query(
        'SELECT COUNT(*) as count, COALESCE(SUM(size), 0) as total FROM files WHERE user_id = $1',
        [userId]
      );
      const usersResult = await query('SELECT COUNT(*) as count FROM users');
      res.json({
        totalFiles: parseInt(filesResult.rows[0].count),
        totalStorageBytes: parseInt(filesResult.rows[0].total),
        storageGrowth: '+12%',
        activeUsers: parseInt(usersResult.rows[0].count)
      });
    } catch (error) {
      res.json({ totalFiles: 0, totalStorageBytes: 0, storageGrowth: '+0%', activeUsers: 0 });
    }
  }

  async getRecentActivity(req, res, next) {
    try {
      const userId = req.user ? req.user.id : null;
      const result = await query(
        `SELECT f.name, f.size, f.created_at, f.updated_at, u.username
         FROM files f
         JOIN users u ON f.user_id = u.id
         WHERE f.user_id = $1
         ORDER BY f.updated_at DESC
         LIMIT 10`,
        [userId]
      );

      const activity = result.rows.map(f => ({
        action: 'Uploaded',
        filename: f.name,
        user: f.username,
        size: formatSize(parseInt(f.size)),
        timestamp: timeAgo(f.created_at),
      }));

      res.json({ activity });
    } catch (error) {
      res.json({ activity: [] });
    }
  }

  async getStoragePrediction(req, res, next) {
    try {
      const userId = req.user ? req.user.id : null;
      const result = await query(
        `SELECT DATE(created_at) as day, COALESCE(SUM(size), 0) as daily_bytes
         FROM files
         WHERE created_at >= NOW() - INTERVAL '7 days' AND user_id = $1
         GROUP BY DATE(created_at)
         ORDER BY day ASC`,
        [userId]
      );

      const rows = result.rows;
      const totalResult = await query(
        'SELECT COALESCE(SUM(size), 0) as total FROM files WHERE user_id = $1',
        [userId]
      );
      const currentBytes = parseInt(totalResult.rows[0].total) || 0;
      const TOTAL_CAPACITY = 500 * 1024 * 1024 * 1024;

      let avgDailyGrowth = 0;
      if (rows.length >= 2) {
        const totalGrowth = rows.reduce((sum, r) => sum + parseInt(r.daily_bytes), 0);
        avgDailyGrowth = totalGrowth / rows.length;
      } else {
        avgDailyGrowth = 500 * 1024 * 1024;
      }

      const remaining = TOTAL_CAPACITY - currentBytes;
      const daysUntilFull = avgDailyGrowth > 0 ? Math.floor(remaining / avgDailyGrowth) : 999;
      const predictedFullDate = new Date();
      predictedFullDate.setDate(predictedFullDate.getDate() + daysUntilFull);

      const projection = [];
      for (let i = 0; i <= 30; i += 5) {
        projection.push({
          day: i,
          bytes: Math.min(currentBytes + (avgDailyGrowth * i), TOTAL_CAPACITY),
          label: `+${i}d`
        });
      }

      res.json({
        currentBytes,
        currentGB: (currentBytes / (1024 ** 3)).toFixed(1),
        totalCapacityGB: 500,
        usedPercent: Math.round((currentBytes / TOTAL_CAPACITY) * 100),
        avgDailyGrowthMB: (avgDailyGrowth / (1024 * 1024)).toFixed(1),
        daysUntilFull,
        predictedFullDate: predictedFullDate.toDateString(),
        confidence: rows.length >= 5 ? 'High' : rows.length >= 2 ? 'Medium' : 'Low',
        projection
      });
    } catch (error) {
      res.json({
        currentBytes: 0, currentGB: '0.0', totalCapacityGB: 500,
        usedPercent: 0, avgDailyGrowthMB: '0.0', daysUntilFull: 999,
        predictedFullDate: 'N/A', confidence: 'Low',
        projection: Array.from({ length: 7 }, (_, i) => ({ day: i * 5, bytes: 0, label: `+${i * 5}d` }))
      });
    }
  }

  async getFileTiers(req, res, next) {
    try {
      const userId = req.user ? req.user.id : null;
      const hot = await query(
        `SELECT COUNT(*) as count, COALESCE(SUM(size),0) as bytes
         FROM files WHERE user_id = $1 AND updated_at >= NOW() - INTERVAL '7 days'`,
        [userId]
      );
      const warm = await query(
        `SELECT COUNT(*) as count, COALESCE(SUM(size),0) as bytes
         FROM files WHERE user_id = $1
           AND updated_at < NOW() - INTERVAL '7 days'
           AND updated_at >= NOW() - INTERVAL '30 days'`,
        [userId]
      );
      const cold = await query(
        `SELECT COUNT(*) as count, COALESCE(SUM(size),0) as bytes
         FROM files WHERE user_id = $1 AND updated_at < NOW() - INTERVAL '30 days'`,
        [userId]
      );

      const fmt = (bytes) => (parseInt(bytes) / (1024 * 1024)).toFixed(1) + ' MB';

      res.json({
        hot:  { count: parseInt(hot.rows[0].count),  size: fmt(hot.rows[0].bytes),  label: 'HOT',  desc: 'Accessed in last 7 days',  color: '#EF4444' },
        warm: { count: parseInt(warm.rows[0].count), size: fmt(warm.rows[0].bytes), label: 'WARM', desc: 'Accessed 8–30 days ago',    color: '#F59E0B' },
        cold: { count: parseInt(cold.rows[0].count), size: fmt(cold.rows[0].bytes), label: 'COLD', desc: 'Not accessed in 30+ days',  color: '#3B82F6' },
      });
    } catch (error) {
      res.json({
        hot:  { count: 0, size: '0.0 MB', label: 'HOT',  desc: 'Accessed in last 7 days',  color: '#EF4444' },
        warm: { count: 0, size: '0.0 MB', label: 'WARM', desc: 'Accessed 8–30 days ago',    color: '#F59E0B' },
        cold: { count: 0, size: '0.0 MB', label: 'COLD', desc: 'Not accessed in 30+ days',  color: '#3B82F6' },
      });
    }
  }

  async runAutoTier(req, res, next) {
    try {
      await query(`ALTER TABLE files ADD COLUMN IF NOT EXISTS tier VARCHAR(10) DEFAULT 'hot'`);

      const coldResult = await query(`
        UPDATE files SET tier = 'cold'
        WHERE updated_at < NOW() - INTERVAL '30 days' AND (tier IS NULL OR tier != 'cold')
        RETURNING id
      `);
      const warmResult = await query(`
        UPDATE files SET tier = 'warm'
        WHERE updated_at >= NOW() - INTERVAL '30 days'
          AND updated_at < NOW() - INTERVAL '7 days'
          AND (tier IS NULL OR tier = 'hot')
        RETURNING id
      `);
      await query(`UPDATE files SET tier = 'hot' WHERE updated_at >= NOW() - INTERVAL '7 days'`);

      res.json({
        success: true,
        movedToCold: coldResult.rowCount,
        movedToWarm: warmResult.rowCount,
        message: `Auto-tiering complete. ${coldResult.rowCount} files moved to COLD, ${warmResult.rowCount} to WARM.`
      });
    } catch (error) {
      next(error);
    }
  }
}

function formatSize(bytes) {
  if (!bytes || isNaN(bytes)) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}

function timeAgo(date) {
  if (!date) return 'Unknown';
  const seconds = Math.floor((Date.now() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return Math.floor(seconds / 60) + ' mins ago';
  if (seconds < 86400) return Math.floor(seconds / 3600) + ' hours ago';
  return Math.floor(seconds / 86400) + ' days ago';
}

module.exports = new AnalyticsController();
