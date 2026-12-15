import { Router } from 'express';
import { biometricController } from '../controllers/biometric.controller.js';
import {
  iclockDeviceLimiter,
  iclockIpLimiter,
  verifyBiometricDevice,
} from '../middleware/biometric-device.middleware.js';

const router = Router();

// Devices authenticate by registered serial (plus optional IP allowlist), not a JWT.
router.use(iclockIpLimiter);
router.use(iclockDeviceLimiter);
router.use(verifyBiometricDevice);

// ZKTeco ADMS Protocol Endpoints
router.get('/cdata', biometricController.handleCdata);
router.post('/cdata', biometricController.handleCdata);
router.get('/getrequest', biometricController.handleGetRequest);
router.post('/devicecmd', biometricController.handleDeviceCmd);

// Catch-all fallback for any other device subpaths
router.use((_req, res) => {
  res.setHeader('Content-Type', 'text/plain');
  res.status(200).send('OK\r\n');
});

export const biometricRoutes = router;
