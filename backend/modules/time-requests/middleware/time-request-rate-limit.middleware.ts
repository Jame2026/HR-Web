import type { RequestHandler } from 'express';
import { createRateLimiter } from '../../../middleware/security/rate-limit.middleware.js';

function timeRequestUserLimiter(max: number, message: string): RequestHandler {
  return createRateLimiter({
    windowMs: 60 * 1000,
    max,
    message,
    keyGenerator: req => req.user?.id ? `time_request:${req.user.id}` : (req.ip || req.socket.remoteAddress || 'unknown'),
  });
}

export const timeRequestLimiter = timeRequestUserLimiter(60, 'Too many time request calls. Please wait a moment and try again.');
