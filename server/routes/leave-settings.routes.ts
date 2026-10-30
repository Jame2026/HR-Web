import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { cacheService } from '../services/cache.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';

/** Leave type settings and entitlement rules, mounted at /reference. Reads: signed-in users; writes: global admins. */
const router = Router();
// Mounted inside the reference router, which already runs authenticate for every request.

const requireGlobalAdmin = async (req: Parameters<typeof getModuleAccess>[0]) => {
  if (!(await getModuleAccess(req, 'leave')).global) throw new ForbiddenError('Global administrator access required');
};

const leaveTypeSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(200),
  period_type: z.enum(['daily', 'hourly']),
  rate: z.number().min(0).max(100),
  allow_compensatory: z.boolean(),
  is_unpaid: z.boolean(),
  eligible_for: z.enum(['both', 'male', 'female']),
  excluded_contract_types: z.array(z.string().trim().max(100)).max(100),
  request_in_advance: z.boolean(),
  require_attachment: z.boolean(),
  is_active: z.boolean().default(true),
  // Accepted for compatibility with the client model; not stored on leave_types.
  default_days: z.number().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
}).strict();

const ruleSchema = z.object({
  id: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/),
  code: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(200),
  leave_type_codes: z.array(z.string().trim().min(1).max(20)).max(100),
  total_employee: z.number().int().min(0).max(1_000_000).default(0),
  remark: z.string().max(2000).default(''),
  status: z.enum(['Active', 'Disabled']),
  target_criteria: z.object({ type: z.enum(['nationality', 'contract', 'department', 'all']), values: z.array(z.string().max(200)).max(200) }).strict().or(z.object({}).strict()),
}).strict();

router.get('/leave-types/settings', async (_req, res, next) => {
  try {
    res.json({ success: true, data: (await prisma.leave_types.findMany({ orderBy: { created_at: 'asc' } })).map((row) => ({ ...row, rate: Number(row.rate) })) });
  } catch (error) { next(error); }
});

router.put('/leave-types', validateBody(leaveTypeSchema), async (req, res, next) => {
  try {
    await requireGlobalAdmin(req);
    const { id, default_days: _days, created_at: _created, updated_at: _updated, ...data } = req.body as z.infer<typeof leaveTypeSchema>;
    const row = id
      ? await prisma.leave_types.upsert({ where: { id }, create: { id, ...data }, update: { ...data, updated_at: new Date() } })
      : await prisma.leave_types.create({ data });
    cacheService.invalidatePrefix('ref:leave_types');
    cacheService.invalidatePrefix('http:');
    res.json({ success: true, data: { ...row, rate: Number(row.rate) } });
  } catch (error) { next(error); }
});

router.get('/leave-type-policies', async (_req, res, next) => {
  try {
    res.json({ success: true, data: await prisma.leave_type_policies.findMany({ select: { type: true, default_days: true } }) });
  } catch (error) { next(error); }
});

router.get('/leave-entitlement-rules', async (_req, res, next) => {
  try {
    res.json({ success: true, data: await prisma.leave_entitlement_rules.findMany({ orderBy: { created_at: 'asc' } }) });
  } catch (error) { next(error); }
});

router.put('/leave-entitlement-rules', validateBody(ruleSchema), async (req, res, next) => {
  try {
    await requireGlobalAdmin(req);
    const { id, ...data } = req.body as z.infer<typeof ruleSchema>;
    const row = await prisma.leave_entitlement_rules.upsert({ where: { id }, create: { id, ...data }, update: { ...data, updated_at: new Date() } });
    res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.patch('/leave-entitlement-rules/:id/toggle', async (req, res, next) => {
  try {
    await requireGlobalAdmin(req);
    const current = await prisma.leave_entitlement_rules.findUnique({ where: { id: req.params.id }, select: { status: true } });
    if (!current) throw new NotFoundError('Entitlement rule not found');
    const row = await prisma.leave_entitlement_rules.update({
      where: { id: req.params.id }, data: { status: current.status === 'Active' ? 'Disabled' : 'Active', updated_at: new Date() },
    });
    res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/leave-entitlement-rules/:id', async (req, res, next) => {
  try {
    await requireGlobalAdmin(req);
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(req.params.id)) throw new ValidationError('Invalid rule ID');
    const { count } = await prisma.leave_entitlement_rules.deleteMany({ where: { id: req.params.id } });
    if (!count) throw new NotFoundError('Entitlement rule not found');
    res.json({ success: true, data: { id: req.params.id } });
  } catch (error) { next(error); }
});

export const leaveSettingsRoutes = router;
