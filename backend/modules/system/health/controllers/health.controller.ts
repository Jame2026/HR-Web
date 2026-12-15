import { Request, Response } from 'express';
import { BaseController } from '../../../../controllers/base.controller.js';
import { prisma } from '../../../../config/database.js';
import { logger } from '../../../../config/logger.js';

export class HealthController extends BaseController {
  check = (_req: Request, res: Response) => {
    return this.ok(res, {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    }, 'Server is healthy');
  };

  readiness = async (_req: Request, res: Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return this.ok(res, {
        status: 'ready',
        database: 'connected',
        timestamp: new Date().toISOString(),
      }, 'Server is ready');
    } catch (err) {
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
