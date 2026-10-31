import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ValidationError } from '../utils/http-error.js';

/** Audit log, read-only ('audit-log' module, branch-scoped). There is deliberately no update or delete. */
const router = Router();
router.use(authenticate);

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
