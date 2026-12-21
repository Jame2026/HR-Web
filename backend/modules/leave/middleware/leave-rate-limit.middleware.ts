import type { RequestHandler } from 'express';
import { createRateLimiter } from '../../../middleware/security/rate-limit.middleware.js';

function leaveUserRateLimiter(windowMs: number, max: number, message: string): RequestHandler {
  return createRateLimiter({
    windowMs,
    max,
    message,
    keyGenerator: req => req.user?.id ? `leave:${req.user.id}` : (req.ip || req.socket.remoteAddress || 'unknown'),
  });
}

export const leaveWriteLimiter = leaveUserRateLimiter(60 * 1000, 30, 'Too many leave requests. Please wait a moment and try again.');
export const leaveDecisionLimiter = leaveUserRateLimiter(60 * 1000, 30, 'Too many leave decisions. Please wait a moment and try again.');
export const leaveBulkLimiter = leaveUserRateLimiter(60 * 1000, 10, 'Too many bulk leave operations. Please wait a moment and try again.');
export const leaveCalculateLimiter = leaveUserRateLimiter(60 * 1000, 60, 'Too many leave calculation requests. Please wait a moment.');
export const leaveRolloverLimiter = leaveUserRateLimiter(10 * 60 * 1000, 5, 'Too many annual leave rollover requests. Please wait and try again.');
