const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const analyticsController = require('../controllers/analyticsController');

router.get('/', auth, analyticsController.getStats.bind(analyticsController));
router.get('/activity', auth, analyticsController.getRecentActivity.bind(analyticsController));
router.get('/prediction', auth, analyticsController.getStoragePrediction.bind(analyticsController));
router.get('/tiers', auth, analyticsController.getFileTiers.bind(analyticsController));
router.post('/autotier', auth, analyticsController.runAutoTier.bind(analyticsController));

module.exports = router;
