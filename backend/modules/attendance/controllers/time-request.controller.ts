import { evaluateTimeRequestWorkflow, getTimeRequestWorkflow, legacyTimeRequestSteps, resolveTimeRequestWorkflow, timeRequestStepsSchema, validateTimeRequestSteps } from '../services/time-request-approval-flow.js';
import type { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { syncTimeRequestAttendance } from '../services/time-request-attendance.js';
import { loadAttendanceDay } from '../services/self-attendance-context.js';
import { adjustmentSchedule } from '../services/time-request-calculation.js';
import { prisma } from '../../../config/database.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

const idParams = z.object({ id: z.uuid() });
const decisionRemark = z.object({ remark: z.string().trim().min(1).max(4000) });
const scopeValues = z.array(z.string().trim().min(1).max(200)).max(50);
const approvalGroupInput = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(120),
  sort_order: z.number().int().min(1).max(10000),
  mode: z.enum(['supervisor', 'and', 'or']).default('and'),
  steps: timeRequestStepsSchema.optional(),
  business_units: scopeValues,
  sites: scopeValues,
  departments: scopeValues,
  positions: scopeValues,
  employee_types: scopeValues,
}).strict();

function inScope(allowed: string[], value: string | null) {
  return !allowed.length || allowed.some(item => item.toLowerCase() === 'all' || item.toLowerCase() === value?.trim().toLowerCase());
}

function isAssignedReviewer(request: {
  approver_id: string | null;
  employees_time_requests_employee_idToemployees: { reports_to: string | null };
  time_request_approval_progress?: { reviewer_ids: string[]; workflow?: Prisma.JsonValue } | null;
}, employeeId: string | null) {
  if (!employeeId) return false;
  const progress = request.time_request_approval_progress;
  const workflow = getTimeRequestWorkflow(progress?.workflow);
  if (workflow) {
    const stage = evaluateTimeRequestWorkflow(workflow, employeeId);
    return stage.state === 'pending' && stage.eligibleStepIds.length > 0;
  }
  return progress
    ? progress.reviewer_ids.includes(employeeId)
    : request.approver_id === employeeId || request.employees_time_requests_employee_idToemployees.reports_to === employeeId;
}

const listFilters = z.object({ branchId: z.uuid().optional(), status: z.string().optional(), startDate: z.iso.date().optional(), endDate: z.iso.date().optional() });
/**
 * Require punches matching the correction type; both accepts at least one punch.
 */
const requestInput = z.object({
  employee_id: z.uuid(),
  auto_approve: z.boolean().optional().default(false),
  branch_id: z.uuid().nullable().optional(),
  approver_id: z.uuid().nullable().optional(),
  date: z.iso.date(),
  request_type: z.enum(['in', 'out', 'both']),
  requested_time_in: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/).nullable().optional(),
  requested_time_out: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/).nullable().optional(),
  work_location_id: z.uuid().nullable().optional(),
  reason: z.string().trim().min(1).max(4000),
  remark: z.string().trim().max(4000).nullable().optional(),
  attachment_url: z.string().max(4000).nullable().optional(),
  attachment_name: z.string().max(1000).nullable().optional(),
}).refine((data) => data.request_type === 'in' ? Boolean(data.requested_time_in) && !data.requested_time_out : data.request_type === 'out' ? Boolean(data.requested_time_out) && !data.requested_time_in : Boolean(data.requested_time_in || data.requested_time_out), { message: 'Requested times must match the request type' });

const include = {
  time_request_approval_progress: { select: { mode: true, reviewer_ids: true, approved_ids: true, workflow: true } },
  employees_time_requests_employee_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true, department: true, division: true, role: true, position: true, site: true, employment_type: true, branch_id: true, reports_to: true } },
  employees_time_requests_approver_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
  employees_time_requests_approved_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
  users: { select: { email: true, raw_user_meta_data: true } },
  branches: { select: { id: true, name: true } },
  work_locations: { select: { id: true, name: true } },
} as const;

/**
 * Convert optional HH:mm or HH:mm:ss input to Prisma's UTC TIME date.
 */
function time(value: string | null | undefined) {
  if (!value) return null;
  const timeValue = value.length === 5 ? `${value}:00` : value;
  return new Date(`1970-01-01T${timeValue}Z`);
}

/**
 * Format request dates, times, and relation aliases for the frontend.
 */
function serialize(request: any) {
  const employee = request.employees_time_requests_employee_idToemployees;
  const { users: creator, time_request_approval_progress: progress, ...fields } = request;
  const workflow = getTimeRequestWorkflow(progress?.workflow);
  const stage = workflow && evaluateTimeRequestWorkflow(workflow);
  const publicProgress = workflow && stage ? {
    mode: progress.mode,
    reviewer_ids: progress.reviewer_ids,
    approved_ids: progress.approved_ids,
    current_step: request.status === 'pending' && stage.state === 'pending' ? stage.step : null,
    eligible_reviewer_ids: request.status === 'pending' && stage.state === 'pending'
      ? (progress.reviewer_ids as string[]).filter(id => isAssignedReviewer(request, id))
      : [],
    steps: workflow.steps.map(step => ({
      id: step.id, step: step.step, title: step.flowTitle,
      condition: step.conditionPrefix || step.approvalCondition,
      reviewer_ids: step.participants,
      approved_ids: workflow.decisions.filter(decision => decision.stepId === step.id).map(decision => decision.employeeId),
    })),
  } : progress;

  const metadata = creator?.raw_user_meta_data;
  const creatorName = [metadata?.display_name, metadata?.full_name, metadata?.name, creator?.email]
    .find((value) => typeof value === 'string' && value.trim());
  const approvedBy = request.employees_time_requests_approved_byToemployees;
  return {
    ...fields,
    time_request_approval_progress: publicProgress ?? null,
    creator_name: creatorName?.trim() || null,
    approved_by_name: approvedBy?.display_name || `${approvedBy?.last_name || ''} ${approvedBy?.first_name || ''}`.trim() || null,
    date: request.date.toISOString().slice(0, 10),
    requested_time_in: request.requested_time_in?.toISOString().slice(11, 19) ?? null,
    requested_time_out: request.requested_time_out?.toISOString().slice(11, 19) ?? null,
    employees: employee,
    approvers: request.employees_time_requests_approver_idToemployees,
    requester_name: employee?.display_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || 'Staff',
  };
}

/**
 * Record request activity without failing the action if auditing fails.
 */
async function audit(req: any, action: 'created' | 'updated' | 'deleted', request: any, description: string) {
  await prisma.audit_logs.create({ data: {
    module: 'attendance', action, entity_type: 'time_request', entity_id: request.id,
    actor_name: req.user?.email || 'Unknown', actor_role: req.user?.role || 'Staff',
    description, branch_id: request.branch_id,
  } }).catch(() => undefined);
}

/**
 * Fetch a non-deleted request or throw NotFoundError.
 */
async function getRequest(id: string) {
  const request = await prisma.time_requests.findFirst({ where: { id, deleted_at: null }, include });
  if (!request) throw new NotFoundError('Time request not found');
  return request;
}

/**
 * Scope requests by global, branch, or employee access; null denies list access.
 */
function listScope(access: ModuleAccess): Record<string, string> | null {
  if (access.global) return {};
  if (access.hasModule) return access.branchId ? { branch_id: access.branchId } : {};
  if (access.employeeId) return { employee_id: access.employeeId };
  return null;
}

export class TimeRequestController {
  readonly router = Router();

  /**
   * Register authenticated routes with validation, access checks, and pending-only decisions.
   */
  constructor() {
    const router = this.router;
    router.use(authenticate);

/**
 * List accessible requests with optional date, status, and global branch filters.
 */
router.get('/', async (req, res, next) => {
  try {
    const input = listFilters.safeParse(req.query);
    if (!input.success) throw new ValidationError('Invalid time-request filters');
    const access = await getModuleAccess(req, 'attendance');
    const scope = listScope(access);
    if (scope === null) return res.json({ success: true, data: [] });
    const where: any = { deleted_at: null, ...scope };
    if (input.data.branchId && access.global) where.branch_id = input.data.branchId;
    if (input.data.status && input.data.status !== 'all') where.status = input.data.status;
    if (input.data.startDate || input.data.endDate) where.date = { ...(input.data.startDate ? { gte: new Date(`${input.data.startDate}T00:00:00.000Z`) } : {}), ...(input.data.endDate ? { lte: new Date(`${input.data.endDate}T00:00:00.000Z`) } : {}) };
    const requests = await prisma.time_requests.findMany({ where, include, orderBy: { created_at: 'desc' } });
    return res.json({ success: true, data: requests.map(serialize) });
  } catch (error) { next(error); }
});

/**
 * Check employee access and resolve the requested day's schedule using its attendance location.
 */
router.get('/schedule', async (req, res, next) => {
  try {
    const input = z.object({ employeeId: z.uuid(), date: z.iso.date() }).safeParse(req.query);
    if (!input.success) throw new ValidationError('Invalid schedule filters');
    const access = await getModuleAccess(req, 'attendance');
    const employee = await prisma.employees.findFirst({ where: { id: input.data.employeeId, deleted_at: null }, select: { branch_id: true } });
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: input.data.employeeId, branchId: employee.branch_id });
    const attendance = await prisma.attendance_records.findFirst({ where: { employee_id: input.data.employeeId, date: new Date(`${input.data.date}T00:00:00Z`), deleted_at: null }, select: { work_location_id: true } });
    const { ctx, assignmentRules } = await loadAttendanceDay(input.data.employeeId, input.data.date, prisma, attendance?.work_location_id);
    return res.json({ success: true, data: adjustmentSchedule(ctx, assignmentRules) });
  } catch (error) { next(error); }
});

function loadApprovalEmployee(id: string) {
  return prisma.employees.findFirst({
    where: { id, deleted_at: null },
    select: { id: true, branch_id: true, reports_to: true, head_of_department_id: true, bu_full_name: true, site: true, department: true, position: true, employment_type: true },
  });
}

async function resolveApprovalGroup(employee: NonNullable<Awaited<ReturnType<typeof loadApprovalEmployee>>>) {
  const groups = await prisma.time_request_approval_groups.findMany({ orderBy: { sort_order: 'asc' } });
  const group = groups.find(rule => inScope(rule.business_units, employee.bu_full_name)
    && inScope(rule.sites, employee.site) && inScope(rule.departments, employee.department)
    && inScope(rule.positions, employee.position) && inScope(rule.employee_types, employee.employment_type));
  if (!group) return null;
  if (group.steps != null) {
    const workflow = await resolveTimeRequestWorkflow(prisma, group.steps, employee);
    return { mode: group.mode, reviewer_ids: [...new Set(workflow.steps.flatMap(step => step.participants))], workflow };
  }
  if (group?.mode === 'supervisor') {
    if (!employee.reports_to || employee.reports_to === employee.id) throw new ValidationError('Assign a line supervisor for this employee');
    const supervisor = await prisma.employees.findFirst({ where: { id: employee.reports_to, deleted_at: null, status: 'active' }, select: { id: true } });
    if (!supervisor) throw new ValidationError('The assigned line supervisor is unavailable');
    return { mode: group.mode, reviewer_ids: [supervisor.id] };
  }
  if (group?.mode === 'and' || group?.mode === 'or') {
    let departmentHead = employee.head_of_department_id;
    if (!departmentHead && employee.branch_id && employee.department) {
      const departments = await prisma.departments.findMany({
        where: { branch_id: employee.branch_id, deleted_at: null, name: { equals: employee.department, mode: 'insensitive' } },
        select: { head_of_department_id: true }, take: 2,
      });
      if (departments.length === 1) departmentHead = departments[0].head_of_department_id;
    }
    const candidates = [...new Set([employee.reports_to, departmentHead].filter((id): id is string => Boolean(id && id !== employee.id)))];
    const active = await prisma.employees.findMany({ where: { id: { in: candidates }, deleted_at: null, status: 'active' }, select: { id: true } });
    const activeIds = new Set(active.map(({ id }) => id));
    const reviewerIds = candidates.filter(id => activeIds.has(id));
    if (reviewerIds.length < (group.mode === 'and' ? 2 : 1)) {
      throw new ValidationError('The matching approval group has missing or unavailable reviewers');
    }
    return { mode: group.mode, reviewer_ids: reviewerIds };
  }
  throw new ConflictError('The matching Time Request approval group has an invalid condition');
}

router.get('/approval-preview', async (req, res, next) => {
  try {
    const input = z.object({ employeeId: z.uuid() }).safeParse(req.query);
    if (!input.success) throw new ValidationError('Choose an employee');
    const access = await getModuleAccess(req, 'attendance');
    const employee = await loadApprovalEmployee(input.data.employeeId);
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id });
    const progress = await resolveApprovalGroup(employee);
    if (!progress) return res.json({ success: true, data: null });
    const reviewers = await prisma.employees.findMany({
      where: { id: { in: progress.reviewer_ids } },
      select: { id: true, first_name: true, last_name: true, display_name: true },
    });
    return res.json({ success: true, data: { mode: progress.mode, steps: progress.workflow?.steps.map(step => ({ id: step.id, step: step.step, title: step.flowTitle, condition: step.conditionPrefix || step.approvalCondition, reviewer_ids: step.participants })), reviewers: progress.reviewer_ids.map(id => reviewers.find(reviewer => reviewer.id === id)) } });
  } catch (error) { next(error); }
});

async function requireApprovalSettingsAccess(req: Parameters<typeof getModuleAccess>[0]) {
  const access = await getModuleAccess(req, 'attendance');
  if (!access.global || !access.isSuperAdmin) throw new ForbiddenError('Only global Super Admins can manage Time Request approval settings');
}

const hrReviewerSettingKey = 'time_request_hr_reviewer_ids';
const reviewerIdsSchema = z.array(z.uuid()).max(50);

async function loadTimeRequestHrReviewers() {
  const setting = await prisma.system_settings.findUnique({ where: { key: hrReviewerSettingKey }, select: { value: true } });
  const ids = reviewerIdsSchema.parse(JSON.parse(setting?.value ?? '[]'));
  return [...new Set(ids)];
}

router.get('/hr-reviewers', async (req, res, next) => {
  try {
    await requireApprovalSettingsAccess(req);
    return res.json({ success: true, data: JSON.stringify(await loadTimeRequestHrReviewers()) });
  } catch (error) { next(error); }
});

router.put('/hr-reviewers', async (req, res, next) => {
  try {
    await requireApprovalSettingsAccess(req);
    const input = z.object({ ids: reviewerIdsSchema }).safeParse(req.body);
    if (!input.success) throw new ValidationError('Select valid HR reviewers');
    const ids = [...new Set(input.data.ids)];
    if (ids.length) {
      const available = await prisma.employees.count({ where: { id: { in: ids }, deleted_at: null } });
      if (available !== ids.length) throw new ValidationError('One or more HR reviewers are unavailable');
    }
    const value = JSON.stringify(ids);
    await prisma.system_settings.upsert({
      where: { key: hrReviewerSettingKey },
      create: { key: hrReviewerSettingKey, value, type: 'json' },
      update: { value, updated_at: new Date() },
    });
    return res.json({ success: true, data: value });
  } catch (error) { next(error); }
});

/** Send private in-app copies without making notification delivery part of the decision. */
async function notifyTimeRequestHrReviewers(request: { id: string; date: Date; branch_id: string | null; time_request_approval_progress?: { workflow?: Prisma.JsonValue } | null }, outcome: string, actorUserId?: string) {
  try {
    const workflow = getTimeRequestWorkflow(request.time_request_approval_progress?.workflow);
    const ids = [...new Set([...(await loadTimeRequestHrReviewers()), ...(workflow?.ccEmployeeIds ?? [])])];
    if (!ids.length) return;
    const employees = await prisma.employees.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: { id: true, email: true },
    });
    const emails = employees.flatMap(employee => employee.email ? [employee.email] : []);
    const assignments = await prisma.user_role_assignments.findMany({
      where: {
        deleted_at: null, user_id: { not: null },
        OR: [
          { user_id: { in: employees.map(employee => employee.id) } },
          { email: { in: emails, mode: 'insensitive' } },
        ],
      },
      select: { user_id: true },
    });
    const recipients = [...new Set(assignments.flatMap(({ user_id }) => user_id && user_id !== actorUserId ? [user_id] : []))];
    if (!recipients.length) return;
    await prisma.notifications.createMany({
      data: recipients.map(recipient => ({
        recipient_user_id: recipient, title: 'Time Request (CC)', type: 'info', source: 'attendance',
        message: `The Time Request for ${request.date.toISOString().slice(0, 10)} was ${outcome}.`,
        entity_id: request.id, branch_id: request.branch_id,
      })),
    });
  } catch {
    // A delivery failure must not undo a decision or prompt the reviewer to submit it again.
  }
}

router.get('/approval-groups', async (req, res, next) => {
  try {
    await requireApprovalSettingsAccess(req);
    const groups = await prisma.time_request_approval_groups.findMany({ orderBy: { sort_order: 'asc' } });
    return res.json({ success: true, data: groups.map(group => ({ ...group, steps: group.steps ?? legacyTimeRequestSteps(group.mode) })) });
  } catch (error) { next(error); }
});

router.post('/approval-groups', async (req, res, next) => {
  try {
    await requireApprovalSettingsAccess(req);
    const parsed = approvalGroupInput.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Enter a name, a priority, and a valid approval condition');
    const { id, ...data } = parsed.data;
    if (data.steps) validateTimeRequestSteps(data.steps);
    const duplicate = await prisma.time_request_approval_groups.findUnique({ where: { sort_order: data.sort_order } });
    if (duplicate && duplicate.id !== id) throw new ConflictError('An approval group already uses this priority');
    const group = id
      ? await prisma.time_request_approval_groups.update({ where: { id }, data })
      : await prisma.time_request_approval_groups.create({ data });
    return res.json({ success: true, data: group });
  } catch (error) { next(error); }
});

router.delete('/approval-groups/:id', async (req, res, next) => {
  try {
    await requireApprovalSettingsAccess(req);
    const parsed = idParams.safeParse(req.params);
    if (!parsed.success) throw new ValidationError('Invalid approval group ID');
    const deleted = await prisma.time_request_approval_groups.deleteMany({ where: { id: parsed.data.id } });
    if (!deleted.count) throw new NotFoundError('Approval group not found');
    return res.json({ success: true, data: { id: parsed.data.id } });
  } catch (error) { next(error); }
});

/**
 * Create a pending request, or atomically approve and apply a global administrator's direct correction.
 */
router.post('/', async (req, res, next) => {
  try {
    const input = requestInput.safeParse(req.body);
    if (!input.success) throw new ValidationError('Invalid time-request data');
    const access = await getModuleAccess(req, 'attendance');
    if (!access.hasModule) throw new ForbiddenError('You do not have permission to create time requests');
    const { auto_approve: autoApprove, ...fields } = input.data;
    if (autoApprove && !access.global) throw new ForbiddenError('Only global administrators can automatically approve time requests');
    const employee = await loadApprovalEmployee(input.data.employee_id);
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: input.data.employee_id, branchId: employee.branch_id }, { allowOwn: false });
    const progress = autoApprove ? null : await resolveApprovalGroup(employee);
    const approverId = progress?.reviewer_ids[0] ?? (fields.approver_id || employee.reports_to);
    if (!autoApprove && (!approverId || approverId === fields.employee_id)) {
      throw new ValidationError('No supervisor or approver found for this employee');
    }
    const data = {
      ...fields, approver_id: autoApprove ? null : approverId,
      ...(progress && { time_request_approval_progress: { create: progress } }),
      branch_id: input.data.branch_id || employee.branch_id, date: new Date(`${input.data.date}T00:00:00.000Z`),
      requested_time_in: time(input.data.requested_time_in), requested_time_out: time(input.data.requested_time_out),
      created_by: req.user!.id, status: autoApprove ? 'record' : 'pending',
      ...(autoApprove ? { approved_by: access.employeeId, approved_at: new Date() } : {}),
    };
    const request = autoApprove ? await prisma.$transaction(async (tx) => {
      const created = await tx.time_requests.create({ data, include });
      await syncTimeRequestAttendance(tx, created, req.user?.email || 'Administrator');
      return created;
    }) : await prisma.time_requests.create({ data, include });
    await audit(req, 'created', request, `${autoApprove ? 'Created, automatically approved and synced' : 'Created'} Time Request for employee on ${input.data.date} (${input.data.request_type})`);
    return res.status(201).json({ success: true, data: serialize(request) });
  } catch (error) { next(error); }
});

/**
 * Save an attachment on an accessible active request without changing its decision or punches.
 */
router.post('/:id/attachment', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params);
    const body = z.object({ attachment_url: z.url().max(4000).refine(value => /^https?:\/\//i.test(value)), attachment_name: z.string().trim().min(1).max(1000) }).strict().safeParse(req.body);
    if (!parsed.success || !body.success) throw new ValidationError('Invalid attachment data');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id });
    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.time_requests.updateMany({ where: { id: request.id, deleted_at: null }, data: { ...body.data, updated_at: new Date() } });
      if (!saved.count) throw new ConflictError('Time request was deleted');
      return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
    });
    await audit(req, 'updated', updated, 'Updated Time Request attachment');
    return res.json({ success: true, data: serialize(updated) });
  } catch (error) { next(error); }
});

/** Approve and apply an authorized request atomically. Super Admins may decide their own pending requests. */
router.post('/:id/approve', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
    const body = decisionRemark.safeParse(req.body ?? {});
    if (!body.success) throw new ValidationError('An approval reason is required (up to 4000 characters).');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
    if (request.employee_id === access.employeeId && !access.isSuperAdmin) throw new ForbiddenError('Self-approval is not allowed');
    const isSupervisor = isAssignedReviewer(request, access.employeeId);
    if (!isSupervisor && !access.isSuperAdmin && (!access.global || request.time_request_approval_progress)) throw new ForbiddenError('Only the assigned supervisor can approve this request');
    const progress = request.time_request_approval_progress;
    const reviewerId = access.employeeId;
    const workflow = getTimeRequestWorkflow(progress?.workflow);
    const stage = workflow && evaluateTimeRequestWorkflow(workflow, reviewerId ?? '');
    if (stage?.state === 'invalid') throw new ConflictError(stage.reason);
    if (!workflow && progress?.mode === 'and' && reviewerId && progress.approved_ids.includes(reviewerId)) {
      throw new ConflictError('You already approved this Time Request');
    }
    const approvedIds = progress && isSupervisor && reviewerId
      ? [...new Set([...progress.approved_ids, reviewerId])]
      : progress?.approved_ids ?? [];
    const nextWorkflow = workflow && stage?.state === 'pending' && reviewerId && stage.eligibleStepIds.length
      ? { ...workflow, decisions: [...workflow.decisions, ...stage.eligibleStepIds.map(stepId => ({ stepId, employeeId: reviewerId }))] }
      : workflow;
    const complete = nextWorkflow
      ? access.isSuperAdmin || evaluateTimeRequestWorkflow(nextWorkflow).state === 'complete'
      : progress?.mode !== 'and' || !isSupervisor || approvedIds.length >= progress.reviewer_ids.length;
    const updated = await prisma.$transaction(async (tx) => {
      const decisionDate = new Date(Math.max(Date.now(), request.updated_at?.getTime() + 1 || 0));
      const claimed = await tx.time_requests.updateMany({
        where: { id: request.id, status: 'pending', deleted_at: null, ...(progress && { updated_at: request.updated_at }) },
        data: {
          updated_at: decisionDate,
          ...(complete && { status: 'approved', approved_by: reviewerId, approved_at: decisionDate }),
        },
      });
      if (!claimed.count) throw new ConflictError('Time request was already decided or deleted, or another approval was recorded. Refresh and try again.');
      if (progress) {
        await tx.time_request_approval_progress.update({
          where: { request_id: request.id }, data: { approved_ids: approvedIds, ...(nextWorkflow && { workflow: nextWorkflow }) },
        });
      }
      const current = await tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
      if (complete) await syncTimeRequestAttendance(tx, current, req.user?.email || 'Administrator');
      return current;
    });
    const description = complete ? 'Approved Time Request and synced attendance' : 'Approved one step of the Time Request';
    await audit(req, 'updated', updated, `${description}. Remark: ${body.data.remark}`);
    await notifyTimeRequestHrReviewers(updated, complete ? 'approved' : 'partially approved', req.user?.id);
    return res.json({ success: true, data: serialize(updated) });
  } catch (error) { next(error); }
});

/**
 * Reject an authorized pending request with a reason, leaving attendance unchanged.
 */
router.post('/:id/reject', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); const body = z.object({ reason: z.string().trim().min(1).max(4000) }).safeParse(req.body);
    if (!parsed.success || !body.success) throw new ValidationError('Invalid rejection data');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
    if (request.employee_id === access.employeeId && !access.isSuperAdmin) throw new ForbiddenError('Self-rejection is not allowed');
    const isSupervisor = isAssignedReviewer(request, access.employeeId);
    if (!isSupervisor && !access.isSuperAdmin && (!access.global || request.time_request_approval_progress)) throw new ForbiddenError('Only the assigned supervisor can reject this request');
    /**
     * Claim only an active pending request so rejection cannot overwrite another decision.
     */
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.time_requests.updateMany({ where: { id: request.id, status: 'pending', deleted_at: null, ...(request.time_request_approval_progress?.workflow && { updated_at: request.updated_at }) }, data: { status: 'rejected', rejection_reason: body.data.reason, approved_by: access.employeeId, approved_at: new Date(), updated_at: new Date() } });
      if (!claimed.count) throw new ConflictError('Time request was already decided or deleted');
      return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
    });
    await audit(req, 'updated', updated, 'Rejected Time Request');
    await notifyTimeRequestHrReviewers(updated, 'rejected', req.user?.id);
    return res.json({ success: true, data: serialize(updated) });
  } catch (error) { next(error); }
});

/** Cancel a pending request and retain it in the request history. */
router.post('/:id/void', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params);
    const body = decisionRemark.safeParse(req.body ?? {});
    if (!parsed.success) throw new ValidationError('Invalid time request ID');
    if (!body.success) throw new ValidationError('A void reason is required (up to 4000 characters).');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    const isSupervisor = isAssignedReviewer(request, access.employeeId);
    if (!access.isSuperAdmin && (request.employee_id === access.employeeId || (!isSupervisor && (!access.global || request.time_request_approval_progress)))) {
      throw new ForbiddenError('Only an authorized reviewer can void this request');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.time_requests.updateMany({
        where: { id: request.id, status: 'pending', deleted_at: null, ...(request.time_request_approval_progress?.workflow && { updated_at: request.updated_at }) },
        data: { status: 'cancelled', updated_at: new Date() },
      });
      if (!claimed.count) throw new ConflictError('Time request was already decided or deleted');
      return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
    });
    await audit(req, 'updated', updated, `Voided Time Request. Remark: ${body.data.remark}`);
    await notifyTimeRequestHrReviewers(updated, 'voided', req.user?.id);
    return res.json({ success: true, data: serialize(updated) });
  } catch (error) { next(error); }
});

/**
 * Soft-delete an accessible request; approved attendance changes remain in place.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    const ownPending = request.employee_id === access.employeeId && request.status === 'pending';
    if (!ownPending) assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    const updated = await prisma.time_requests.update({ where: { id: request.id }, data: { deleted_at: new Date(), updated_at: new Date() } });
    await audit(req, 'deleted', updated, 'Deleted Time Request');
    return res.json({ success: true, data: { id: request.id } });
  } catch (error) { next(error); }
});

  }
}

export const timeRequestController = new TimeRequestController();


