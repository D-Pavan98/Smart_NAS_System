const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const chunkController = require('../controllers/chunkController');

const TEMP_DIR = path.join(__dirname, '../../uploads/temp');
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

const chunkStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, TEMP_DIR),
  filename: (req, file, cb) => cb(null, `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`)
});

const chunkUpload = multer({ storage: chunkStorage, limits: { fileSize: 10 * 1024 * 1024 } });

router.post('/init', chunkController.initChunkUpload.bind(chunkController));
router.post('/upload', chunkUpload.single('chunk'), chunkController.uploadChunk.bind(chunkController));
router.post('/finalize', chunkController.finalizeUpload.bind(chunkController));
router.get('/progress/:uploadId', chunkController.getUploadProgress.bind(chunkController));

module.exports = router;
