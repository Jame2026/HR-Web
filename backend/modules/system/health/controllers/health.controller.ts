import { Request, Response } from 'express';
import { BaseController } from '../../../../controllers/base.controller.js';
import { prisma } from '../../../../config/database.js';
import { logger } from '../../../../config/logger.js';

const READINESS_CACHE_MS = 5000;
let lastReadiness: { ok: boolean; checkedAt: number } | null = null;

export class HealthController extends BaseController {
  check = (_req: Request, res: Response) => {
    return this.ok(res, {
      status: 'healthy',
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    }, 'Server is healthy');
  };

  readiness = async (_req: Request, res: Response) => {
    const now = Date.now();
    if (lastReadiness && now - lastReadiness.checkedAt < READINESS_CACHE_MS) {
      if (lastReadiness.ok) {
        return this.ok(res, {
          status: 'ready',
          database: 'connected',
          timestamp: new Date(lastReadiness.checkedAt).toISOString(),
        }, 'Server is ready');
      }
      return res.status(503).json({
        success: false,
        status: 'unhealthy',
        database: 'disconnected',
      });
    }
    try {
      await prisma.$queryRaw`SELECT 1`;
      lastReadiness = { ok: true, checkedAt: now };
      return this.ok(res, {
        status: 'ready',
        database: 'connected',
        timestamp: new Date(now).toISOString(),
      }, 'Server is ready');
    } catch (err) {
      lastReadiness = { ok: false, checkedAt: now };
      logger.error('[Health] Database ping failed:', err);
      return res.status(503).json({
        success: false,
        status: 'unhealthy',
        database: 'disconnected',
      });
    }
  };
}

export const healthController = new HealthController();
