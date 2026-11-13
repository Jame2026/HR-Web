import { Router, type Request } from 'express';
import { z } from 'zod';
import { organizationDataService } from '../services/organization-data.service.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { cacheService } from '../../../services/cache.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

const router = Router();
router.use(authenticate);
async function requireCompanyOrganizationAccess(req: Request) {
  await requireModuleAccess(req, 'branches');
  const assignment = await organizationDataService.findFirst('user_role_assignments', { where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] }, select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' } });
  const role = assignment?.app_roles;
  if (!role || role.branch_id || !(role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('branches') || role.allowed_modules.includes('organization'))) throw new ForbiddenError('Company-wide organization access is required');
}
function validId(id: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new ValidationError('Invalid record ID');
  }
  return id;
}
function organizationAudit(req: Request, entityType: string, description: string) { return { actorName: req.user?.email || req.user!.id, actorRole: req.user?.role || 'Staff', entityType, description }; }
const contractTypeSchema = z.object({
  name: z.string().trim().min(1).max(200),
  term: z.enum(['None', 'Probation', 'FDC', 'UDC']).default('None'),
  period_months: z.number().int().min(0).max(2147483647).nullable().optional(),
  alert_days_before: z.number().int().min(0).max(2147483647).optional().default(30),
  status: z.enum(['active', 'disabled']).default('active'),
  sort_order: z.number().int().min(0).max(100000).optional().default(0),
}).strict();
const createContractTypeSchema = contractTypeSchema;
const updateContractTypeSchema = contractTypeSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
function invalidateContractTypes() {
  cacheService.invalidatePrefix('ref:contract-types');
  cacheService.invalidatePrefix('http:');
}

router.get('/contract-types', async (_req, res, next) => {
  try {
    const rows = await organizationDataService.findMany('contract_types', {
      where: { deleted_at: null },
      select: { id: true, name: true, status: true, sort_order: true, term: true, period_months: true, alert_days_before: true, branch_id: true, created_at: true, updated_at: true },
      orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
    });
    return res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.post('/contract-types', validateBody(createContractTypeSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await organizationDataService.createWithAudit('contract_types', {
          name: req.body.name,
          term: req.body.term ?? 'None',
          period_months: req.body.period_months,
          alert_days_before: req.body.alert_days_before ?? 30,
          status: req.body.status ?? 'active',
          sort_order: req.body.sort_order ?? 0,
          branch_id: null,
        }, organizationAudit(req, 'contract_type', 'Created contract type'));
    invalidateContractTypes();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.patch('/contract-types/:id', validateBody(updateContractTypeSchema), async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    const row = await organizationDataService.updateWithAudit('contract_types', id, {
          ...(req.body.name !== undefined ? { name: req.body.name } : {}),
          ...(req.body.term !== undefined ? { term: req.body.term } : {}),
          ...(req.body.period_months !== undefined ? { period_months: req.body.period_months } : {}),
          ...(req.body.alert_days_before !== undefined ? { alert_days_before: req.body.alert_days_before } : {}),
          ...(req.body.status !== undefined ? { status: req.body.status } : {}),
          ...(req.body.sort_order !== undefined ? { sort_order: req.body.sort_order } : {}),
          updated_at: new Date(),
        }, 'Contract type not found', organizationAudit(req, 'contract_type', 'Updated contract type'));
    invalidateContractTypes();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.delete('/contract-types/:id', async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    await organizationDataService.softDeleteWithAudit('contract_types', id, 'Contract type not found', organizationAudit(req, 'contract_type', 'Deleted contract type'));
    invalidateContractTypes();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});


export const organizationContractTypeController = router;
