import { Request, Response, NextFunction } from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { logger } from '../../../../config/logger.js';
import { auditService, AuditService } from '../../audit/services/audit.service.js';
import { businessDataExportService, BusinessDataExportService } from '../services/business-data-export.service.js';

export class BusinessDataExportController {
  constructor(
    private readonly service: BusinessDataExportService = businessDataExportService,
    private readonly audits: AuditService = auditService,
  ) {}

  download = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const exportedAt = new Date();
      await this.audits.create({
        module: 'settings',
        action: 'processed',
        entity_type: 'business_data_export',
        actor_name: req.user?.email || req.user?.id || 'Unknown',
        actor_role: req.user?.role || 'SUPER_ADMIN',
        branch_id: null,
        description: 'Exported all HRMS business data as JSON',
      });

      const filename = `hrmsystem-business-data-${exportedAt.toISOString().replace(/[:.]/g, '-')}.json`;
      res.status(200);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');

      await pipeline(Readable.from(this.service.streamJson(exportedAt)), res);
    } catch (error) {
      if (!res.headersSent) return next(error);
      logger.error('[Business data export] Streaming failed:', error);
      if (!res.destroyed) res.destroy(error as Error);
    }
  };
}

export const businessDataExportController = new BusinessDataExportController();
