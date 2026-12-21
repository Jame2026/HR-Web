import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { createRateLimiter } from '../../../../middleware/security/rate-limit.middleware.js';
import { recycleBinController } from '../controllers/recycle-bin.controller.js';

const recycleBinLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 40,
  keyGenerator: req => req.user?.id ? `recycle-bin:${req.user.id}` : (req.ip || req.socket.remoteAddress || 'unknown'),
});

const router = Router();
router.use(authenticate);
router.use(recycleBinLimiter);
router.get('/', recycleBinController.list);
router.get('/:table/:id', recycleBinController.detail);
router.post('/:table/:id/restore', recycleBinController.restore);
router.delete('/:table/:id', recycleBinController.purge);

export const recycleBinRoutes = router;
