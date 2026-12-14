const express = require('express');
const router = express.Router();
const os = require('os');
const auth = require('../middleware/auth');
const networkController = require('../controllers/networkController');

router.get('/stats', networkController.getNetworkStats);
router.get('/devices', networkController.getConnectedDevices);

router.get('/share-link', auth, (req, res) => {
  try {
    const interfaces = os.networkInterfaces();
    let localIP = null;

    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        // Skip loopback and non-IPv4
        if (iface.family === 'IPv4' && !iface.internal) {
          localIP = iface.address;
          break;
        }
      }
      if (localIP) break;
    }

    if (!localIP) {
      return res.status(500).json({ error: 'Could not detect local IP address' });
    }

    const port = process.env.PORT || 3001;
    const frontendPort = 3000;

    res.json({
      ip: localIP,
      frontendUrl: `http://${localIP}:${frontendPort}`,
      backendUrl: `http://${localIP}:${port}`,
      frontendPort,
      backendPort: port,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get network info' });
  }
});

module.exports = router;
