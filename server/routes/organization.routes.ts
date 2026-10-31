import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { employeeScopeWhere, requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { projectEmployee } from '../services/employee-projection.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { cacheService } from '../services/cache.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';

const router = Router();
router.use(authenticate);
const fields = {
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(100).nullable(),
  head_of_division_id: z.string().uuid().nullable(),
  head_of_division_name: z.string().trim().max(200).nullable(),
  status: z.enum(['active', 'disabled']),
};
const createSchema = z.object(fields).strict();
const updateSchema = z.object(fields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const departmentFields = {
  name: z.string().trim().min(1).max(200),
  parent_department_id: z.string().uuid().nullable(),
  parent_department_name: z.string().trim().max(200).nullable(),
  head_of_department_id: z.string().uuid().nullable(),
  head_of_department_name: z.string().trim().max(200).nullable(),
  sort_order: z.number().int().min(0).max(100000),
  status: z.enum(['active', 'disabled']),
};
const createDepartmentSchema = z.object(departmentFields).strict();
const updateDepartmentSchema = z.object(departmentFields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const positionFields = {
  name: z.string().trim().min(1).max(200),
  tax_position: z.string().trim().max(200).nullable(),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
};
const createPositionSchema = z.object(positionFields).strict();
const updatePositionSchema = z.object(positionFields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const importPositionsSchema = z.object({ positions: z.array(createPositionSchema).min(1).max(100) }).strict();
const bulkDeletePositionsSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict();

async function requireCompanyOrganizationAccess(req: Request) {
  await requireModuleAccess(req, 'branches');
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' },
  });
  const role = assignment?.app_roles;
  if (!role || role.branch_id || !(role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('branches'))) {
    throw new ForbiddenError('Company-wide organization access is required');
  }
}
function validId(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new ValidationError('Invalid record ID');
  return id;
}
function invalidate() {
  cacheService.invalidatePrefix('ref:divisions');
  cacheService.invalidatePrefix('http:');
}
function validateDepartmentParent(parentId: string | null | undefined, id?: string) {
  if (parentId && parentId === id) throw new ValidationError('A department cannot be its own parent');
}
function invalidateDepartments() {
  cacheService.invalidatePrefix('ref:departments');
  cacheService.invalidatePrefix('http:');
}
function invalidatePositions() {
  cacheService.invalidatePrefix('ref:positions');
  cacheService.invalidatePrefix('http:');
}

router.post('/positions', validateBody(createPositionSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.positions.create({ data: { ...req.body, branch_id: null } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'position', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created position' } });
      return item;
    });
    invalidatePositions();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.post('/positions/bulk', validateBody(importPositionsSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const rows = await prisma.$transaction(async (tx) => {
      const created = [];
      for (const position of req.body.positions) {
        const item = await tx.positions.create({ data: { ...position, branch_id: null } });
        created.push(item);
        await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'position', entity_id: item.id,
          actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Imported position' } });
      }
      return created;
    });
    invalidatePositions();
    return res.status(201).json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.patch('/positions/:id', validateBody(updatePositionSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.positions.updateMany({ where: { id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Position not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'position', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated position' } });
      return tx.positions.findUniqueOrThrow({ where: { id } });
    });
    invalidatePositions();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.post('/positions/bulk-delete', validateBody(bulkDeletePositionsSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const ids = [...new Set<string>(req.body.ids)];
    const deletedAt = new Date();
    const rows = await prisma.$transaction(async (tx) => {
      const existing = await tx.positions.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true } });
      if (existing.length !== ids.length) throw new NotFoundError('One or more positions were not found');
      await tx.positions.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: deletedAt, updated_at: deletedAt } });
      for (const item of existing) await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'position', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted position' } });
      return existing.map(({ id }) => id);
    });
    invalidatePositions();
    return res.json({ success: true, data: { ids: rows } });
  } catch (error) { next(error); }
});

router.delete('/positions/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.positions.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Position not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'position', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted position' } });
    });
    invalidatePositions();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

router.post('/departments', validateBody(createDepartmentSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    validateDepartmentParent(req.body.parent_department_id);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.departments.create({ data: { ...req.body, branch_id: null } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'department', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created department' } });
      return item;
    });
    invalidateDepartments();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.patch('/departments/:id', validateBody(updateDepartmentSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    validateDepartmentParent(req.body.parent_department_id, id);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.departments.updateMany({ where: { id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Department not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'department', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated department' } });
      return tx.departments.findUniqueOrThrow({ where: { id } });
    });
    invalidateDepartments();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/departments/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.departments.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Department not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'department', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted department' } });
    });
    invalidateDepartments();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

router.post('/divisions', validateBody(createSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.divisions.create({ data: {
        name: req.body.name, code: req.body.code, head_of_division_id: req.body.head_of_division_id,
        head_of_division_name: req.body.head_of_division_name, status: req.body.status, branch_id: null,
      } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'division', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created division' } });
      return item;
    });
    invalidate();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.patch('/divisions/:id', validateBody(updateSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.divisions.updateMany({ where: { id, deleted_at: null }, data: {
        name: req.body.name, code: req.body.code, head_of_division_id: req.body.head_of_division_id,
        head_of_division_name: req.body.head_of_division_name, status: req.body.status, updated_at: new Date(),
      } });
      if (!result.count) throw new NotFoundError('Division not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'division', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated division' } });
      return tx.divisions.findUniqueOrThrow({ where: { id } });
    });
    invalidate();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/divisions/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.divisions.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Division not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'division', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted division' } });
    });
    invalidate();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

const employeeTypeSchema = z.object({
  name: z.string().trim().min(1).max(200),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
}).strict();
const createEmployeeTypeSchema = employeeTypeSchema;
const updateEmployeeTypeSchema = employeeTypeSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
function invalidateEmployeeTypes() {
  cacheService.invalidatePrefix('ref:employee-types');
  cacheService.invalidatePrefix('http:');
}

router.post('/employee-types', validateBody(createEmployeeTypeSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.employee_types.create({ data: { name: req.body.name, status: req.body.status, sort_order: req.body.sort_order, branch_id: null } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'employee_type', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created employee type' } });
      return item;
    });
    invalidateEmployeeTypes();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.patch('/employee-types/:id', validateBody(updateEmployeeTypeSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.employee_types.updateMany({ where: { id, deleted_at: null }, data: { name: req.body.name, status: req.body.status, sort_order: req.body.sort_order, updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Employee type not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'employee_type', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated employee type' } });
      return tx.employee_types.findUniqueOrThrow({ where: { id } });
    });
    invalidateEmployeeTypes();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.delete('/employee-types/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.employee_types.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Employee type not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'employee_type', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted employee type' } });
    });
    invalidateEmployeeTypes();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});


const employeeLevelSchema = z.object({
  name: z.string().trim().min(1).max(200),
  remark: z.string().trim().max(2000).nullable(),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
}).strict();
const createEmployeeLevelSchema = employeeLevelSchema;
const updateEmployeeLevelSchema = employeeLevelSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
function invalidateEmployeeLevels() {
  cacheService.invalidatePrefix('ref:employee-levels');
  cacheService.invalidatePrefix('http:');
}

router.post('/employee-levels', validateBody(createEmployeeLevelSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.employee_levels.create({ data: { name: req.body.name, remark: req.body.remark, status: req.body.status, sort_order: req.body.sort_order, branch_id: null } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'employee_level', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created employee level' } });
      return item;
    });
    invalidateEmployeeLevels();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.patch('/employee-levels/:id', validateBody(updateEmployeeLevelSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.employee_levels.updateMany({ where: { id, deleted_at: null }, data: { name: req.body.name, remark: req.body.remark, status: req.body.status, sort_order: req.body.sort_order, updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Employee level not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'employee_level', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated employee level' } });
      return tx.employee_levels.findUniqueOrThrow({ where: { id } });
    });
    invalidateEmployeeLevels();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.delete('/employee-levels/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.employee_levels.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Employee level not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'employee_level', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted employee level' } });
    });
    invalidateEmployeeLevels();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});


const contractTypeSchema = z.object({
  name: z.string().trim().min(1).max(200),
  term: z.enum(['None', 'Probation', 'FDC', 'UDC']),
  period_months: z.number().int().min(0).max(2147483647).nullable(),
  alert_days_before: z.number().int().min(0).max(2147483647),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
}).strict();
const createContractTypeSchema = contractTypeSchema;
const updateContractTypeSchema = contractTypeSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
function invalidateContractTypes() {
  cacheService.invalidatePrefix('ref:contract-types');
  cacheService.invalidatePrefix('http:');
}

router.post('/contract-types', validateBody(createContractTypeSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.contract_types.create({ data: { name: req.body.name, term: req.body.term, period_months: req.body.period_months, alert_days_before: req.body.alert_days_before, status: req.body.status, sort_order: req.body.sort_order, branch_id: null } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'contract_type', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created contract type' } });
      return item;
    });
    invalidateContractTypes();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.patch('/contract-types/:id', validateBody(updateContractTypeSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.contract_types.updateMany({ where: { id, deleted_at: null }, data: { name: req.body.name, term: req.body.term, period_months: req.body.period_months, alert_days_before: req.body.alert_days_before, status: req.body.status, sort_order: req.body.sort_order, updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Contract type not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'contract_type', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated contract type' } });
      return tx.contract_types.findUniqueOrThrow({ where: { id } });
    });
    invalidateContractTypes();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.delete('/contract-types/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.contract_types.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Contract type not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'contract_type', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted contract type' } });
    });
    invalidateContractTypes();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});


// Keep the numeric IDs expected by the existing Unity client without losing bigint precision.
function unityId(id: bigint): number {
  const value = Number(id);
  if (!Number.isSafeInteger(value)) throw new Error('Unity ID exceeds the supported client range');
  return value;
}

router.get('/unity-apps', async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'unity-apps');
    const employeeWhere = { deleted_at: null, ...employeeScopeWhere(access) };
    const companyWide = access.global || !access.branchId;
    const [apps, accesses, usageLogs] = await Promise.all([
      prisma.unity_apps.findMany({ where: { deleted_at: null }, orderBy: { name: 'asc' } }),
      prisma.app_access.findMany({
        where: { is_active: true, unity_apps: { deleted_at: null }, employees: employeeWhere },
        include: { employees: { select: { first_name: true, last_name: true, role: true, department: true, avatar_url: true } } },
      }),
      prisma.app_usage_logs.findMany({
        where: { unity_apps: { deleted_at: null }, ...(companyWide
          ? { OR: [{ employee_id: null }, { employees: employeeWhere }] }
          : { employees: employeeWhere }) },
        include: { unity_apps: { select: { name: true, icon: true, color: true } }, employees: { select: { first_name: true, last_name: true, avatar_url: true } } },
        orderBy: [{ logged_at: 'desc' }, { id: 'desc' }], take: 100,
      }),
    ]);
    return res.json({ success: true, data: {
      apps: apps.map((row) => ({ ...row, id: unityId(row.id), monthly_cost: row.monthly_cost == null ? null : Number(row.monthly_cost) })),
      accesses: accesses.map((row) => ({ ...row, id: unityId(row.id), app_id: unityId(row.app_id), employees: projectEmployee(row.employees, false) })),
      usageLogs: usageLogs.map((row) => ({ ...row, id: unityId(row.id), app_id: unityId(row.app_id), employees: row.employees ? projectEmployee(row.employees, false) : null })),
    } });
  } catch (error) { next(error); }
});

export const organizationRoutes = router;
