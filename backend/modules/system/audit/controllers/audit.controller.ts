import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { BaseController } from '../../../../controllers/base.controller.js';
import { getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { auditService, AuditService } from '../services/audit.service.js';

export class AuditController extends BaseController {
  constructor(private service: AuditService = auditService) { super(); }

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({
        module: z.string().trim().min(1).max(100), action: z.string().trim().min(1).max(100),
        entity_type: z.string().max(100).nullable().optional(), entity_id: z.string().uuid().nullable().optional(),
        description: z.string().max(4000).nullable().optional(), metadata: z.record(z.string(), z.unknown()).optional(),
        branch_id: z.string().uuid().nullable().optional(),
      }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid audit activity');
      const access = await getModuleAccess(req, body.data.module);
      const branchId = body.data.branch_id ?? req.user?.branchId ?? null;
      if (!access.global && (!access.hasModule || (access.branchId && branchId && branchId !== access.branchId))) {
        return this.ok(res, null);
      }
      const row = await this.service.create({
        ...body.data,
        metadata: body.data.metadata as Prisma.InputJsonValue | undefined,
        actor_name: req.user?.email || req.user?.id || 'Unknown',
        actor_role: req.user?.role || 'Staff',
        branch_id: branchId,
      });
      return this.created(res, row);
    } catch (error) { next(error); }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ limit: z.coerce.number().int().min(1).max(1000).optional(), module: z.string().max(100).optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid audit log filters');
      const access = await getModuleAccess(req, 'audit-log');
      if (!access.hasModule) return this.ok(res, []);
      const rows = await this.service.list({ module: query.data.module, branchId: access.branchId, global: access.global, limit: query.data.limit ?? 300 });
      return this.ok(res, rows);
    } catch (error) { next(error); }
  };
}

export const auditController = new AuditController();
