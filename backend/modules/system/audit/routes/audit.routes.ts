import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { createRateLimiter } from '../../../../middleware/security/rate-limit.middleware.js';
import { auditController } from '../controllers/audit.controller.js';

const auditWriteLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator: req => req.user?.id ? `audit-write:${req.user.id}` : (req.ip || req.socket.remoteAddress || 'unknown'),
});
const auditReadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: req => req.user?.id ? `audit-read:${req.user.id}` : (req.ip || req.socket.remoteAddress || 'unknown'),
});

const router = Router();
router.use(authenticate);
router.post('/', auditWriteLimiter, auditController.create);
router.get('/', auditReadLimiter, auditController.list);

export const auditRoutes = router;
