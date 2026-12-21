import type { Request, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { createRateLimiter } from '../../../middleware/security/rate-limit.middleware.js';
import { getRequestAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

function userRateLimiter(max: number, message: string): RequestHandler {
  return createRateLimiter({
    windowMs: 60 * 1000,
    max,
    message,
    keyGenerator: req => req.user?.id ? `approval_flow:${req.user.id}` : (req.ip || req.socket.remoteAddress || 'unknown'),
  });
}

export const approvalDecisionLimiter = userRateLimiter(30, 'Too many approval decisions. Please wait a moment and try again.');
export const approvalPreviewLimiter = userRateLimiter(60, 'Too many approval preview requests. Please wait a moment.');
export const approvalSearchLimiter = userRateLimiter(60, 'Too many employee search requests. Please wait a moment.');
export const approvalSettingsLimiter = userRateLimiter(30, 'Too many approval settings requests. Please wait a moment.');

export function jsonRouteHandler(action: (req: Request) => Promise<unknown>): RequestHandler {
  return async (req, res, next) => {
    try {
      const data = await action(req);
      return res.json({ success: true, data });
    } catch (error) {
      if (error instanceof z.ZodError) return next(new ValidationError(error.issues[0]?.message || 'Invalid approval flow'));
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return next(new ConflictError(req.path.startsWith('/modules')
          ? 'That module code is already in use'
          : 'That order is already in use for this module'));
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return next(new NotFoundError('Approval configuration not found'));
      }
      next(error);
    }
  };
}

export const requireGlobalSuperAdmin: RequestHandler = async (req, _res, next) => {
  try {
    const access = await getRequestAccess(req, 'admin');
    if (!access.isSuperAdmin || !access.global) throw new ForbiddenError('Only global Super Admins can manage approval flows');
    next();
  } catch (error) { next(error); }
};
