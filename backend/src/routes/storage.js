const express = require('express');
const router = express.Router();
const storageController = require('../controllers/storageController');

router.get('/info', storageController.getStorageInfo);
router.get('/usage', storageController.getStorageUsage);
router.get('/analytics', storageController.getStorageAnalytics);
router.get('/recommendations', storageController.getStorageRecommendations);
router.get('/health', storageController.getStorageHealth);
router.post('/optimize', storageController.optimizeStorage);
router.post('/quota', storageController.setStorageQuota);

module.exports = router;
