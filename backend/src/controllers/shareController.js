const crypto = require('crypto');
const path = require('path');
const { query } = require('../database/connection');

const BASE_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

class ShareController {
  async createShareLink(req, res, next) {
    try {
      const { fileId, expiresIn, maxDownloads } = req.body;
      const userId = req.user ? req.user.id : 1;

      if (!fileId) return res.status(400).json({ error: 'fileId is required' });

      // Verify file exists
      const fileResult = await query('SELECT * FROM files WHERE id = $1', [fileId]);
      if (!fileResult.rows.length) return res.status(404).json({ error: 'File not found' });

      // Create share_links table if not exists
      await query(`
        CREATE TABLE IF NOT EXISTS share_links (
          id SERIAL PRIMARY KEY,
          file_id INTEGER REFERENCES files(id) ON DELETE CASCADE,
          token VARCHAR(64) UNIQUE NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          max_downloads INTEGER DEFAULT NULL,
          download_count INTEGER DEFAULT 0,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);

      const token = crypto.randomBytes(32).toString('hex');
      const hours = parseInt(expiresIn) || 24;
      const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);

      const result = await query(
        `INSERT INTO share_links (file_id, token, expires_at, max_downloads, download_count, created_by)
         VALUES ($1, $2, $3, $4, 0, $5) RETURNING *`,
        [fileId, token, expiresAt, maxDownloads || null, userId]
      );

      const shareLink = result.rows[0];
      const shareUrl = `${BASE_URL}/share/${token}`;

      res.status(201).json({
        success: true,
        shareLink: { ...shareLink, url: shareUrl, filename: fileResult.rows[0].original_name }
      });
    } catch (error) {
      next(error);
    }
  }

  async accessShareLink(req, res, next) {
    try {
      const { token } = req.params;

      const result = await query(
        `SELECT sl.*, f.file_path, f.original_name 
         FROM share_links sl JOIN files f ON sl.file_id = f.id
         WHERE sl.token = $1`,
        [token]
      );

      if (!result.rows.length) return res.status(404).json({ error: 'Share link not found' });

      const link = result.rows[0];

      if (new Date(link.expires_at) < new Date()) {
        return res.status(410).json({ error: 'This share link has expired' });
      }

      if (link.max_downloads && link.download_count >= link.max_downloads) {
        return res.status(410).json({ error: 'Maximum downloads reached for this link' });
      }

      // Increment download count
      await query('UPDATE share_links SET download_count = download_count + 1 WHERE token = $1', [token]);

      res.download(link.file_path, link.original_name);
    } catch (error) {
      next(error);
    }
  }

  async listShareLinks(req, res, next) {
    try {
      const userId = req.user ? req.user.id : 1;

      // Ensure table exists
      await query(`
        CREATE TABLE IF NOT EXISTS share_links (
          id SERIAL PRIMARY KEY,
          file_id INTEGER,
          token VARCHAR(64) UNIQUE NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          max_downloads INTEGER DEFAULT NULL,
          download_count INTEGER DEFAULT 0,
          created_by INTEGER,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `);

      const result = await query(
        `SELECT sl.*, f.original_name as filename
         FROM share_links sl 
         LEFT JOIN files f ON sl.file_id = f.id
         WHERE sl.created_by = $1
         ORDER BY sl.created_at DESC`,
        [userId]
      );

      const BASE_URL_local = process.env.FRONTEND_URL || 'http://localhost:3000';
      const links = result.rows.map(l => ({
        ...l,
        url: `${BASE_URL_local}/share/${l.token}`,
        expired: new Date(l.expires_at) < new Date(),
        exhausted: l.max_downloads && l.download_count >= l.max_downloads,
      }));

      res.json({ links });
    } catch (error) {
      next(error);
    }
  }

  async revokeShareLink(req, res, next) {
    try {
      const { id } = req.params;
      const userId = req.user ? req.user.id : 1;

      const result = await query(
        'DELETE FROM share_links WHERE id = $1 AND created_by = $2 RETURNING id',
        [id, userId]
      );

      if (!result.rows.length) return res.status(404).json({ error: 'Share link not found' });

      res.json({ success: true, message: 'Share link revoked' });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ShareController();
