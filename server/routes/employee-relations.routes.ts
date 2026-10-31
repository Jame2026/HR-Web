import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { getModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { parseModelData, serializeModelRow } from '../services/model-fields.js';
import { projectEmployee } from '../services/employee-projection.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { branchRecordRouter, recordRouter } from './record-router.js';
import { trainingRoomRoutes } from './training-room.routes.js';

/** Movements, exits, training, disciplinary, performance and complaints, mounted at /hr. */
const router = Router();
router.use(authenticate);
router.use(trainingRoomRoutes);

const employeeOwned = { ownerPath: ['employees'], ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [] as string[], employeeExtraFields: [] as string[] };

/** Performance review's task summary exposes only status/date aggregates for an in-scope employee. */
router.get('/performance/employees/:employeeId/task-stats', async (req, res, next) => {
  try {
    const employeeId = req.params.employeeId;
    if (!uuid.safeParse(employeeId).success) throw new ValidationError('Invalid employee ID');
    const access = await getModuleAccess(req, 'performance');
    const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!employee) throw new NotFoundError('Employee not found');
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { task_view_all_employees: true, task_view_own_branch: true } } }, orderBy: { updated_at: 'desc' },
    });
    const ownTaskStats = access.employeeId === employee.id;
    const allTasks = Boolean(assignment?.app_roles?.task_view_all_employees);
    const ownBranchTasks = Boolean(assignment?.app_roles?.task_view_own_branch && access.branchId && access.branchId === employee.branch_id);
    if (!ownTaskStats && (!access.hasModule || (!access.global && !allTasks && !ownBranchTasks))) throw new ForbiddenError('Performance and task visibility permission is required for this employee');
    const rows = await prisma.tasks.findMany({ where: { assigned_to: employeeId, deleted_at: null }, select: { status: true, due_date: true } });
    const today = new Date().toISOString().slice(0, 10);
    const done = rows.filter((row) => row.status === 'done').length;
    const overdue = rows.filter((row) => row.due_date && row.due_date.toISOString().slice(0, 10) < today && row.status !== 'done').length;
    return res.json({ success: true, data: { total: rows.length, done, overdue } });
  } catch (error) { next(error); }
});

const changeStatusItemSchema = z.object({
  id: z.string().trim().min(1).max(100), name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(100).nullable().optional(), remark: z.string().trim().max(1000).nullable().optional(),
  change_contract: z.boolean(), status: z.enum(['active', 'inactive']), display_order: z.number().int().min(0).max(10000),
}).strict();
const changeStatusItemsSchema = z.array(changeStatusItemSchema).max(200);
const CHANGE_STATUS_KEY = 'movement_change_status_types';

router.get('/movements/change-status-types', async (req, res, next) => {
  try {
    await getModuleAccess(req, 'employees').then((access) => {
      if (!access.hasModule) throw new ForbiddenError('Employee movement access is required');
    });
    const row = await prisma.system_settings.findUnique({ where: { key: CHANGE_STATUS_KEY }, select: { value: true } });
    if (!row?.value) return res.json({ success: true, data: [] });
    let parsed: unknown;
    try { parsed = JSON.parse(row.value); } catch { throw new ValidationError('Saved movement status settings are invalid'); }
    const result = changeStatusItemsSchema.safeParse(parsed);
    if (!result.success) throw new ValidationError('Saved movement status settings are invalid');
    return res.json({ success: true, data: result.data });
  } catch (error) { next(error); }
});

router.put('/movements/change-status-types', async (req, res, next) => {
  try {
    const access = await getModuleAccess(req, 'employees');
    if (!access.global && !(access.hasModule && !access.branchId)) throw new ForbiddenError('Company-wide employee access is required');
    const parsed = z.object({ items: changeStatusItemsSchema }).strict().safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid movement status types', parsed.error.flatten());
    const value = JSON.stringify(parsed.data.items);
    await prisma.system_settings.upsert({
      where: { key: CHANGE_STATUS_KEY },
      create: { key: CHANGE_STATUS_KEY, value, type: 'json' },
      update: { value, type: 'json', updated_at: new Date() },
    });
    await prisma.audit_logs.create({ data: {
      module: 'employees', action: 'updated', entity_type: 'system_setting', entity_id: randomUUID(),
      actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
      description: 'Updated movement change status types', metadata: { setting_key: CHANGE_STATUS_KEY },
    } });
    return res.json({ success: true, data: parsed.data.items });
  } catch (error) { next(error); }
});

/** Legacy movement entries stored in audit_logs (read-only; audit logs are never deleted through the API). */
router.get('/movements/legacy', async (req, res, next) => {
  try {
    const access = await getModuleAccess(req, 'employees');
    if (!access.hasModule) return res.json({ success: true, data: [] });
    const rows = await prisma.audit_logs.findMany({
      where: { module: 'employees', entity_type: 'movement', ...(access.global || !access.branchId ? {} : { branch_id: access.branchId }) },
      orderBy: { created_at: 'desc' }, take: 2000,
    });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.use('/movements', recordRouter({
  model: 'employee_movements', module: 'employees', ...employeeOwned,
  softDelete: true, filters: ['employee_id', 'movement_type', 'branch_id'], orderBy: [{ effective_date: 'desc' }],
}));
router.use('/exits', recordRouter({
  model: 'employee_exits', module: 'exit', ...employeeOwned,
  filters: ['employee_id', 'status', 'exit_type'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/exit-types', branchRecordRouter({ model: 'exit_types', module: 'exit', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/exit-reason-types', branchRecordRouter({ model: 'exit_reason_types', module: 'exit', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/training/courses', branchRecordRouter({
  model: 'training_courses', module: 'training', publicRead: true, softDelete: true, relations: ['branches'],
  filters: ['branch_id', 'status', 'category'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/training/enrollments', recordRouter({
  model: 'training_enrollments', module: 'training', ...employeeOwned, relations: ['training_courses'],
  // Employees may enrol themselves and report their own progress.
  selfCreate: true, selfFields: ['progress'],
  softDelete: true, filters: ['employee_id', 'course_id', 'status'], orderBy: [{ enrolled_at: 'desc' }],
}));
router.use('/disciplinary/records', recordRouter({
  model: 'disciplinary_records', module: 'disciplinary', ...employeeOwned,
  softDelete: true, filters: ['employee_id', 'status', 'type', 'severity'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/disciplinary/warning-types', branchRecordRouter({ model: 'warning_types', module: 'disciplinary', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/performance/goals', recordRouter({
  model: 'performance_goals', module: 'performance', ...employeeOwned,
  selfFields: ['progress'], filters: ['employee_id', 'status'],
}));
router.use('/performance/reviews', recordRouter({
  model: 'performance_reviews', module: 'performance',
  ownerPath: ['employees_performance_reviews_employee_idToemployees'], ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  employeeAliases: { employee: 'employees_performance_reviews_employee_idToemployees', reviewer: 'employees_performance_reviews_reviewer_idToemployees' },
  filters: ['employee_id', 'reviewer_id', 'status', 'year', 'quarter'], orderBy: [{ created_at: 'desc' }],
}));

// ---- Complaints & suggestions: confidential ('complaints' module) ----
const uuid = z.string().uuid();
const blocked = ['id', 'created_at', 'updated_at'];

/** Anonymous entries never carry the submitter, whoever is viewing. */
function redact(row: Record<string, any>) {
  const out = serializeModelRow('complaints_suggestions', row);
  if (row.show_identity === false) {
    delete out.employee_id;
    delete out.recorded_by;
    delete out.employees;
  } else if (row.employees) {
    out.employees = projectEmployee(row.employees, false);
  }
  return out;
}
const canManage = (access: ModuleAccess, branchId: string | null) =>
  access.global || (access.hasModule && (!access.branchId || branchId === access.branchId));

router.get('/complaints', async (req, res, next) => {
  try {
    const access = await getModuleAccess(req, 'complaints');
    const scope = access.global ? {}
      : access.hasModule ? (access.branchId ? { branch_id: access.branchId } : {})
      : { employee_id: access.employeeId || '00000000-0000-0000-0000-000000000000' };
    const rows = await prisma.complaints_suggestions.findMany({
      where: scope, orderBy: [{ entry_date: 'desc' }, { created_at: 'desc' }], take: 2000,
      include: { employees: true, branches: { select: { id: true, name: true } } },
    });
    res.json({ success: true, data: rows.map(redact) });
  } catch (error) { next(error); }
});

router.post('/complaints', async (req, res, next) => {
  try {
    const { data, errors } = parseModelData('complaints_suggestions', req.body, { mode: 'create', protected: blocked });
    if (errors.length) throw new ValidationError('Invalid entry', { errors });
    const access = await getModuleAccess(req, 'complaints');
    const branchId = (data.branch_id as string | null) ?? null;
    // Anyone may submit their own entry; recording on behalf of others needs the module for that branch.
    const own = !data.employee_id || data.employee_id === access.employeeId;
    if (!own && !canManage(access, branchId)) throw new ForbiddenError('Complaints access is required to record for someone else');
    const row = await prisma.complaints_suggestions.create({ data: { ...data, employee_id: data.employee_id ?? access.employeeId ?? null } as never });
    res.status(201).json({ success: true, data: redact(row as unknown as Record<string, any>) });
  } catch (error) { next(error); }
});

async function loadComplaint(id: string) {
  if (!uuid.safeParse(id).success) throw new ValidationError('Invalid ID');
  const row = await prisma.complaints_suggestions.findUnique({ where: { id } });
  if (!row) throw new NotFoundError('Entry not found');
  return row;
}

router.patch('/complaints/:id', async (req, res, next) => {
  try {
    const { data, errors } = parseModelData('complaints_suggestions', req.body, { mode: 'update', protected: blocked });
    if (errors.length) throw new ValidationError('Invalid update', { errors });
    const row = await loadComplaint(req.params.id);
    const access = await getModuleAccess(req, 'complaints');
    if (!canManage(access, row.branch_id)) throw new ForbiddenError('Complaints access is required');
    if ('branch_id' in data && !canManage(access, (data.branch_id as string | null) ?? null)) throw new ForbiddenError('Moving this entry to that branch is not permitted');
    const updated = await prisma.complaints_suggestions.update({ where: { id: row.id }, data: { ...data, updated_at: new Date() } as never });
    res.json({ success: true, data: redact(updated as unknown as Record<string, any>) });
  } catch (error) { next(error); }
});

router.delete('/complaints/:id', async (req, res, next) => {
  try {
    const row = await loadComplaint(req.params.id);
    const access = await getModuleAccess(req, 'complaints');
    if (!canManage(access, row.branch_id)) throw new ForbiddenError('Complaints access is required');
    await prisma.complaints_suggestions.delete({ where: { id: row.id } });
    res.json({ success: true, data: { id: row.id } });
  } catch (error) { next(error); }
});

export const employeeRelationsRoutes = router;
