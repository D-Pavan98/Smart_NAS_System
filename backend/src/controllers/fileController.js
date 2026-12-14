const path = require('path');
const fs = require('fs');
const { query } = require('../database/connection');

async function uploadFile(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    const file = req.file;
    const { folderId } = req.body;
    const userId = req.user ? req.user.id : null;

    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Check storage quota
    const usageResult = await query(
      'SELECT COALESCE(SUM(size), 0) as used FROM files WHERE user_id = $1',
      [userId]
    );
    const used = parseInt(usageResult.rows[0].used);
    const quota = req.user.storage_quota || 10737418240;
    if (used + file.size > quota) {
      fs.unlinkSync(file.path);
      return res.status(403).json({ error: 'Storage quota exceeded' });
    }

    // DB columns: name, filename, path, size, mime_type, user_id, folder_id
    const result = await query(
      `INSERT INTO files (name, filename, path, size, mime_type, user_id, folder_id, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW()) RETURNING *`,
      [
        file.originalname,           // name (display name)
        file.filename,               // filename (stored filename)
        file.path,                   // path (full disk path)
        file.size,                   // size
        file.mimetype,               // mime_type
        userId,                      // user_id (UUID)
        folderId || null             // folder_id
      ]
    );

    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      file: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
}

async function listFiles(req, res, next) {
  try {
    const userId = req.user ? req.user.id : null;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });

    const { folderId } = req.query;
    const folderCondition = folderId ? 'AND folder_id = $2' : 'AND folder_id IS NULL';
    const params = folderId ? [userId, folderId] : [userId];

    const result = await query(
      `SELECT * FROM files WHERE user_id = $1 ${folderCondition} ORDER BY created_at DESC`,
      params
    );

    const files = result.rows.map(f => ({
      id: f.id,
      name: f.name,
      filename: f.filename,
      size: formatSize(f.size),
      rawSize: f.size,
      mime_type: f.mime_type,
      modified: timeAgo(f.updated_at || f.created_at),
      owner: req.user.username,
      type: 'file',
      tier: f.tier || 'hot'
    }));

    res.json(files);
  } catch (error) {
    next(error);
  }
}

async function downloadFile(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user ? req.user.id : null;

    const result = await query(
      'SELECT * FROM files WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    // Also check file_permissions for shared files
    let fileRecord = result.rows[0];
    if (!fileRecord) {
      const permResult = await query(
        `SELECT f.* FROM files f 
         JOIN file_permissions fp ON f.id = fp.file_id
         WHERE f.id = $1 AND fp.granted_to = $2`,
        [id, userId]
      );
      fileRecord = permResult.rows[0];
    }

    if (!fileRecord) {
      return res.status(404).json({ error: 'File not found or access denied' });
    }

    // Update last_accessed
    await query('UPDATE files SET last_accessed = NOW() WHERE id = $1', [id]);

    res.download(fileRecord.path, fileRecord.name);
  } catch (error) {
    next(error);
  }
}

async function previewFile(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user ? req.user.id : null;

    const result = await query(
      'SELECT * FROM files WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    const fileRecord = result.rows[0];
    if (!fileRecord) {
      return res.status(404).json({ error: 'File not found' });
    }

    await query('UPDATE files SET last_accessed = NOW() WHERE id = $1', [id]);
    res.setHeader('Content-Type', fileRecord.mime_type || 'application/octet-stream');
    res.sendFile(fileRecord.path);
  } catch (error) {
    next(error);
  }
}

async function deleteFile(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user ? req.user.id : null;

    const result = await query(
      'SELECT * FROM files WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    const fileRecord = result.rows[0];
    if (!fileRecord) {
      return res.status(404).json({ error: 'File not found or access denied' });
    }

    await query('DELETE FROM files WHERE id = $1', [id]);

    if (fs.existsSync(fileRecord.path)) {
      fs.unlinkSync(fileRecord.path);
    }

    res.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    next(error);
  }
}

async function getStorageStats(req, res, next) {
  try {
    const userId = req.user ? req.user.id : null;
    const result = await query(
      'SELECT COUNT(*) as count, COALESCE(SUM(size), 0) as total FROM files WHERE user_id = $1',
      [userId]
    );
    const { count, total } = result.rows[0];
    const quota = req.user.storage_quota || 10737418240;

    res.json({
      totalBytes: parseInt(total),
      fileCount: parseInt(count),
      quota,
      usedPercent: Math.round((parseInt(total) / quota) * 100)
    });
  } catch (error) {
    next(error);
  }
}

async function shareWithUser(req, res, next) {
  try {
    const { id: fileId } = req.params;
    const { username, email, permission } = req.body;
    const grantedBy = req.user.id;

    // Find target user
    const userResult = await query(
      'SELECT id, username, email FROM users WHERE username = $1 OR email = $2',
      [username || '', email || '']
    );
    if (!userResult.rows.length) {
      return res.status(404).json({ error: 'User not found' });
    }
    const targetUser = userResult.rows[0];

    // Insert permission
    await query(
      `INSERT INTO file_permissions (file_id, granted_to, granted_by, permission)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (file_id, granted_to) DO UPDATE SET permission = $4`,
      [fileId, targetUser.id, grantedBy, permission || 'read']
    );

    // Emit socket notification
    const io = req.app.get('io');
    if (io) {
      const fileResult = await query('SELECT name FROM files WHERE id = $1', [fileId]);
      const filename = fileResult.rows[0]?.name || 'a file';
      io.to(`user_${targetUser.id}`).emit('file-shared', {
        filename,
        sharedBy: req.user.username
      });
    }

    res.json({ success: true, message: `File shared with ${targetUser.username}` });
  } catch (error) {
    next(error);
  }
}

async function revokeUserAccess(req, res, next) {
  try {
    const { id: fileId, userId: targetUserId } = req.params;
    await query(
      'DELETE FROM file_permissions WHERE file_id = $1 AND granted_to = $2',
      [fileId, targetUserId]
    );
    res.json({ success: true, message: 'Access revoked' });
  } catch (error) {
    next(error);
  }
}

async function getFilePermissions(req, res, next) {
  try {
    const { id: fileId } = req.params;
    const result = await query(
      `SELECT fp.*, u.username, u.email 
       FROM file_permissions fp
       JOIN users u ON fp.granted_to = u.id
       WHERE fp.file_id = $1`,
      [fileId]
    );
    res.json({ permissions: result.rows });
  } catch (error) {
    next(error);
  }
}

async function getSharedWithMe(req, res, next) {
  try {
    const userId = req.user.id;
    const result = await query(
      `SELECT f.*, u.username as owner_name, fp.permission
       FROM files f
       JOIN file_permissions fp ON f.id = fp.file_id
       JOIN users u ON f.user_id = u.id
       WHERE fp.granted_to = $1
       ORDER BY fp.created_at DESC`,
      [userId]
    );

    const files = result.rows.map(f => ({
      id: f.id,
      name: f.name,
      size: formatSize(f.size),
      mime_type: f.mime_type,
      modified: timeAgo(f.updated_at || f.created_at),
      owner: f.owner_name,
      permission: f.permission,
      type: 'file'
    }));

    res.json({ files });
  } catch (error) {
    next(error);
  }
}

async function createFolder(req, res, next) {
  try {
    const { name, parentId } = req.body;
    const userId = req.user.id;

    const result = await query(
      `INSERT INTO folders (name, parent_id, user_id, path, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW()) RETURNING *`,
      [name, parentId || null, userId, name]
    );

    res.status(201).json({ success: true, folder: result.rows[0] });
  } catch (error) {
    next(error);
  }
}

async function getFolderContents(req, res, next) {
  try {
    const { folderId } = req.params;
    const userId = req.user.id;
    const isRoot = folderId === 'root';

    const folderCondition = isRoot ? 'parent_id IS NULL' : 'parent_id = $2';
    const fileCondition = isRoot ? 'folder_id IS NULL' : 'folder_id = $2';
    const params = isRoot ? [userId] : [userId, folderId];

    const foldersResult = await query(
      `SELECT * FROM folders WHERE user_id = $1 AND ${folderCondition} ORDER BY name`,
      params
    );

    const filesResult = await query(
      `SELECT * FROM files WHERE user_id = $1 AND ${fileCondition} ORDER BY created_at DESC`,
      params
    );

    res.json({
      folders: foldersResult.rows,
      files: filesResult.rows.map(f => ({
        id: f.id,
        name: f.name,
        size: formatSize(f.size),
        rawSize: f.size,
        mime_type: f.mime_type,
        modified: timeAgo(f.updated_at || f.created_at),
        type: 'file',
        tier: f.tier || 'hot',
        owner: req.user.username
      }))
    });
  } catch (error) {
    next(error);
  }
}

async function getFolderPath(req, res, next) {
  try {
    const { folderId } = req.params;
    const breadcrumbs = [{ id: null, name: 'Home' }];

    if (folderId === 'root') {
      return res.json({ path: breadcrumbs });
    }

    // Build path recursively
    let currentId = folderId;
    const visited = [];
    while (currentId) {
      const result = await query('SELECT id, name, parent_id FROM folders WHERE id = $1', [currentId]);
      if (!result.rows.length) break;
      const folder = result.rows[0];
      visited.unshift({ id: folder.id, name: folder.name });
      currentId = folder.parent_id;
    }

    res.json({ path: [...breadcrumbs, ...visited] });
  } catch (error) {
    next(error);
  }
}

async function getFileContent(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if owner
    let fileRecord;
    const ownerResult = await query('SELECT * FROM files WHERE id = $1 AND user_id = $2', [id, userId]);
    fileRecord = ownerResult.rows[0];

    // Check if shared with read or write permission
    if (!fileRecord) {
      const permResult = await query(
        `SELECT f.*, fp.permission FROM files f
         JOIN file_permissions fp ON f.id = fp.file_id
         WHERE f.id = $1 AND fp.granted_to = $2`,
        [id, userId]
      );
      fileRecord = permResult.rows[0];
    }

    if (!fileRecord) return res.status(403).json({ error: 'Access denied' });

    const TEXT_EXTENSIONS = ['txt','md','js','ts','jsx','tsx','py','java','go','c','cpp','h','css','html','json','xml','yaml','yml','sh','env','ini','config'];
    const ext = (fileRecord.name || '').split('.').pop().toLowerCase();
    if (!TEXT_EXTENSIONS.includes(ext)) {
      return res.status(400).json({ error: 'File type not supported for viewing' });
    }

    if (!fs.existsSync(fileRecord.path)) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    const content = fs.readFileSync(fileRecord.path, 'utf8');
    res.json({
      content,
      permission: fileRecord.permission || 'write', // owner gets write
      name: fileRecord.name
    });
  } catch (error) {
    next(error);
  }
}

async function updateFileContent(req, res, next) {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { content } = req.body;

    // Check if owner
    let fileRecord;
    const ownerResult = await query('SELECT * FROM files WHERE id = $1 AND user_id = $2', [id, userId]);
    fileRecord = ownerResult.rows[0];

    // Check if shared with write permission
    if (!fileRecord) {
      const permResult = await query(
        `SELECT f.*, fp.permission FROM files f
         JOIN file_permissions fp ON f.id = fp.file_id
         WHERE f.id = $1 AND fp.granted_to = $2 AND fp.permission = 'write'`,
        [id, userId]
      );
      fileRecord = permResult.rows[0];
    }

    if (!fileRecord) return res.status(403).json({ error: 'Write access denied' });

    fs.writeFileSync(fileRecord.path, content, 'utf8');
    await query('UPDATE files SET updated_at = NOW() WHERE id = $1', [id]);

    res.json({ success: true, message: 'File saved successfully' });
  } catch (error) {
    next(error);
  }
}

// Helpers
function formatSize(bytes) {
  if (!bytes) return '0 B';
  bytes = parseInt(bytes);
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

module.exports = {
  uploadFile,
  listFiles,
  downloadFile,
  previewFile,
  deleteFile,
  getStorageStats,
  shareWithUser,
  revokeUserAccess,
  getFilePermissions,
  getSharedWithMe,
  createFolder,
  getFolderContents,
  getFolderPath,
  getFileContent,
  updateFileContent
};
