const express = require('express');
const router = express.Router();
const backupController = require('../controllers/backupController');
const auth = require('../middleware/auth');

router.get('/', auth, backupController.getBackups);
router.get('/scheduled', auth, backupController.getScheduledBackups);
router.get('/history', auth, backupController.getBackupHistory);
router.post('/create', auth, backupController.createBackup);
router.post('/schedule', auth, backupController.scheduleBackup);
router.post('/restore/:id', auth, backupController.restoreBackup);
router.get('/download/:id', auth, backupController.downloadBackup);
router.put('/scheduled/:id', auth, backupController.updateScheduledBackup);
router.delete('/scheduled/:id', auth, backupController.deleteScheduledBackup);
router.get('/:id', auth, backupController.getBackup);
router.delete('/:id', auth, backupController.deleteBackup);

module.exports = router;
