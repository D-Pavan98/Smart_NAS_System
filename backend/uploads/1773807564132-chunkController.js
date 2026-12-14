const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { query } = require('../database/connection');

const CHUNKS_DIR = path.join(__dirname, '../../uploads/chunks');
const UPLOADS_DIR = path.join(__dirname, '../../uploads');

// Ensure dirs exist
if (!fs.existsSync(CHUNKS_DIR)) fs.mkdirSync(CHUNKS_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// In-memory upload session tracker
const uploadSessions = {};

class ChunkController {
  async initChunkUpload(req, res, next) {
    try {
      const { filename, filesize, totalChunks, mimeType } = req.body;
      if (!filename || !filesize || !totalChunks) {
        return res.status(400).json({ error: 'filename, filesize, totalChunks are required' });
      }

      const uploadId = crypto.randomBytes(16).toString('hex');
      const sessionDir = path.join(CHUNKS_DIR, uploadId);
      fs.mkdirSync(sessionDir, { recursive: true });

      uploadSessions[uploadId] = {
        filename,
        filesize: parseInt(filesize),
        totalChunks: parseInt(totalChunks),
        mimeType: mimeType || 'application/octet-stream',
        receivedChunks: [],
        userId: req.user ? req.user.id : 1,
        createdAt: Date.now()
      };

      res.json({ success: true, uploadId, message: 'Upload session initialized' });
    } catch (error) {
      next(error);
    }
  }

  async uploadChunk(req, res, next) {
    try {
      const { uploadId, chunkIndex } = req.body;
      if (!uploadId || chunkIndex === undefined) {
        return res.status(400).json({ error: 'uploadId and chunkIndex are required' });
      }

      const session = uploadSessions[uploadId];
      if (!session) {
        return res.status(404).json({ error: 'Upload session not found or expired' });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'No chunk data provided' });
      }

      const chunkPath = path.join(CHUNKS_DIR, uploadId, `chunk_${chunkIndex}`);
      fs.renameSync(req.file.path, chunkPath);

      const idx = parseInt(chunkIndex);
      if (!session.receivedChunks.includes(idx)) {
        session.receivedChunks.push(idx);
      }

      res.json({
        success: true,
        chunkIndex: idx,
        received: session.receivedChunks.length,
        total: session.totalChunks
      });
    } catch (error) {
      next(error);
    }
  }

  async finalizeUpload(req, res, next) {
    try {
      const { uploadId } = req.body;
      if (!uploadId) return res.status(400).json({ error: 'uploadId is required' });

      const session = uploadSessions[uploadId];
      if (!session) return res.status(404).json({ error: 'Upload session not found' });

      if (session.receivedChunks.length < session.totalChunks) {
        return res.status(400).json({
          error: `Missing chunks. Received ${session.receivedChunks.length}/${session.totalChunks}`
        });
      }

      // Combine all chunks into final file
      const safeFilename = `${Date.now()}_${session.filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const finalPath = path.join(UPLOADS_DIR, safeFilename);
      const writeStream = fs.createWriteStream(finalPath);

      await new Promise((resolve, reject) => {
        const writeNextChunk = (index) => {
          if (index >= session.totalChunks) {
            writeStream.end();
            resolve();
            return;
          }
          const chunkPath = path.join(CHUNKS_DIR, uploadId, `chunk_${index}`);
          const chunkData = fs.readFileSync(chunkPath);
          writeStream.write(chunkData, () => writeNextChunk(index + 1));
        };
        writeStream.on('error', reject);
        writeNextChunk(0);
      });

      // Save to DB
      const result = await query(
        `INSERT INTO files (user_id, filename, original_name, file_path, file_size, mime_type, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW()) RETURNING *`,
        [session.userId, safeFilename, session.filename, finalPath, session.filesize, session.mimeType]
      );

      // Cleanup chunks
      const sessionDir = path.join(CHUNKS_DIR, uploadId);
      fs.rmSync(sessionDir, { recursive: true, force: true });
      delete uploadSessions[uploadId];

      res.json({
        success: true,
        message: 'File assembled successfully',
        file: result.rows[0]
      });
    } catch (error) {
      next(error);
    }
  }

  async getUploadProgress(req, res, next) {
    try {
      const { uploadId } = req.params;
      const session = uploadSessions[uploadId];

      if (!session) {
        return res.status(404).json({ error: 'Upload session not found' });
      }

      res.json({
        uploadId,
        received: session.receivedChunks.length,
        total: session.totalChunks,
        percent: Math.round((session.receivedChunks.length / session.totalChunks) * 100),
        filename: session.filename
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ChunkController();
JADKDLH.VLGLIHLK
