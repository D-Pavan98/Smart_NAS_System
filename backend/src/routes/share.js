const express = require('express');
const router = express.Router();
const shareController = require('../controllers/shareController');

// Public route — no auth needed
router.get('/public/:token', shareController.accessShareLink.bind(shareController));

// Protected routes
router.post('/', shareController.createShareLink.bind(shareController));
router.get('/', shareController.listShareLinks.bind(shareController));
router.delete('/:id', shareController.revokeShareLink.bind(shareController));

module.exports = router;
