import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { assertRecordAccess, requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { cacheService } from '../services/cache.service.js';
import { NotFoundError, ValidationError } from '../utils/http-error.js';

// Mounted inside the authenticated recruitment router.
const router = Router();
const uuid = z.string().uuid();
const statusSchema = z.object({ status: z.enum(['active', 'closed']) }).strict();

function getId(req: Request) {
  const parsed = uuid.safeParse(req.params.id);
  if (!parsed.success) throw new ValidationError('Invalid job posting ID');
  return parsed.data;
}

function audit(req: Request, id: string, action: string, description: string, branchId: string | null) {
  return {
    module: 'hire', entity_type: 'job_posting', entity_id: id, action, description, branch_id: branchId,
    actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
  };
}

router.patch('/jobs/:id/status', async (req, res, next) => {
  try {
    const id = getId(req);
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid job status', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'hire');
    const current = await prisma.job_postings.findFirst({
      where: { id, deleted_at: null }, select: { id: true, branch_id: true },
    });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });

    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({
        where: { id, deleted_at: null, branch_id: current.branch_id }, data: { status: parsed.data.status },
      });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(req, id, 'updated', `Changed job status to ${parsed.data.status}`, current.branch_id) });
    });
    cacheService.invalidatePrefix('http:');
    return res.json({ success: true, data: { id, status: parsed.data.status } });
  } catch (error) { next(error); }
});

router.delete('/jobs/:id', async (req, res, next) => {
  try {
    const id = getId(req);
    const access = await requireModuleAccess(req, 'hire');
    const current = await prisma.job_postings.findFirst({
      where: { id, deleted_at: null }, select: { id: true, branch_id: true },
    });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });

    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({
        where: { id, deleted_at: null, branch_id: current.branch_id },
        data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id },
      });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(req, id, 'deleted', 'Deleted job posting', current.branch_id) });
    });
    cacheService.invalidatePrefix('http:');
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const recruitmentJobRoutes = router;
