import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ValidationError } from '../utils/http-error.js';

/** Audit log, read-only ('audit-log' module, branch-scoped). There is deliberately no update or delete. */
const router = Router();
router.use(authenticate);

router.post('/', async (req, res, next) => {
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
      return res.json({ success: true, data: null });
    }
    const row = await prisma.audit_logs.create({ data: {
      ...body.data,
      metadata: body.data.metadata as Prisma.InputJsonValue | undefined,
      actor_name: req.user?.email || req.user?.id || 'Unknown',
      actor_role: req.user?.role || 'Staff',
      branch_id: branchId,
    } });
    res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.get('/', async (req, res, next) => {
  try {
    const query = z.object({ limit: z.coerce.number().int().min(1).max(1000).optional(), module: z.string().max(100).optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid audit log filters');
    const access = await getModuleAccess(req, 'audit-log');
    if (!access.hasModule) return res.json({ success: true, data: [] });
    const rows = await prisma.audit_logs.findMany({
      where: {
        ...(query.data.module ? { module: query.data.module } : {}),
        ...(access.global || !access.branchId ? {} : { branch_id: access.branchId }),
      },
      include: { branches: { select: { id: true, name: true } } },
      orderBy: { created_at: 'desc' }, take: query.data.limit ?? 300,
    });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

export const auditRoutes = router;
