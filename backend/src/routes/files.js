const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const {
  uploadFile, listFiles, downloadFile, previewFile,
  deleteFile, getStorageStats, shareWithUser,
  revokeUserAccess, getFilePermissions, getSharedWithMe,
  createFolder, getFolderContents, getFolderPath,
  getFileContent, updateFileContent
} = require('../controllers/fileController');

const UPLOADS_DIR = path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`)
});

const upload = multer({ storage, limits: { fileSize: 500 * 1024 * 1024 } });

// ── Static named routes FIRST (before any /:id routes) ──
router.get('/shared-with-me', auth, getSharedWithMe);
router.get('/stats', auth, getStorageStats);
router.post('/upload', auth, upload.single('file'), uploadFile);
router.post('/folders', auth, createFolder);
router.get('/folders/:folderId/path', auth, getFolderPath);
router.get('/folders/:folderId', auth, getFolderContents);
router.get('/', auth, listFiles);

// ── Dynamic /:id routes AFTER static routes ──
router.get('/:id/download', auth, downloadFile);
router.get('/:id/preview', auth, previewFile);
router.get('/:id/content', auth, getFileContent);
router.put('/:id/content', auth, updateFileContent);
router.post('/:id/share', auth, shareWithUser);
router.get('/:id/permissions', auth, getFilePermissions);
router.delete('/:id/share/:userId', auth, revokeUserAccess);
router.delete('/:id', auth, deleteFile);

module.exports = router;
