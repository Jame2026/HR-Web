import type { RequestHandler } from 'express';
import { createRateLimiter } from '../../../middleware/security/rate-limit.middleware.js';

export const overtimeLimiter: RequestHandler = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Too many overtime requests. Please wait a moment and try again.',
  keyGenerator: req => req.user?.id ? `overtime:${req.user.id}` : (req.ip || req.socket.remoteAddress || 'unknown'),
});
