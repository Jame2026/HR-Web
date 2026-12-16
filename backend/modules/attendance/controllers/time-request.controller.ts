import { readApprovalState, getApprovalDecisionRole, findRequestApproval, prepareRequestApproval, startRequestApproval } from '../../approval-flows/approval-flow.service.js';
import { applyApprovalDecisionToModule } from '../../approval-flows/approval-module-actions.js';
import { Router } from 'express';
import { z } from 'zod';
import { syncTimeRequestAttendance } from '../services/time-request-attendance.js';
import { loadAttendanceDay } from '../services/self-attendance-context.js';
import { attachLeaveToRecords, loadHolidayDates } from '../services/attendance-leave-calendar.js';
import { adjustmentSchedule } from '../services/time-request-calculation.js';
import { prisma } from '../../../config/database.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

const idParams = z.object({ id: z.uuid() });
const decisionRemark = z.object({ remark: z.string().trim().min(1).max(4000) });
/** True when the employee is the request's approver or the requester's line supervisor. */
function isAssignedReviewer(request: {
  approver_id: string | null;
  employees_time_requests_employee_idToemployees: { reports_to: string | null };
}, employeeId: string | null) {
  return Boolean(employeeId && (
    request.approver_id === employeeId || request.employees_time_requests_employee_idToemployees.reports_to === employeeId
  ));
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
  const { users: creator, ...fields } = request;
  const metadata = creator?.raw_user_meta_data;
  const creatorName = [metadata?.display_name, metadata?.full_name, metadata?.name, creator?.email]
    .find((value) => typeof value === 'string' && value.trim());
  const approvedBy = request.employees_time_requests_approved_byToemployees;
  return {
    ...fields,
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
/**
 * Match the approval review page's visibility: participants, requesters, and Super Admins.
 */
function canViewApproval(
  approval: { participant_user_ids: string[]; requester_user_ids: string[] } | null | undefined,
  userId: string, access: ModuleAccess,
) {
  return Boolean(approval && (access.isSuperAdmin || approval.participant_user_ids.includes(userId) || approval.requester_user_ids.includes(userId)));
}

/**
 * Name the people a flow request is waiting on, or everyone who approved/rejected once it is decided.
 */
function approvalApproverNames(approval: Parameters<typeof readApprovalState>[0]) {
  const { snapshot, decisions, stage } = readApprovalState(approval);
  const people = snapshot.stages.flatMap(item => item.groups.flat());
  const names = stage
    ? people.filter(person => person.userIds.some(id => stage.userIds.includes(id))).map(person => person.name)
    : decisions.filter(decision => decision.action !== 'cancel')
      .map(decision => people.find(person => person.employeeId === decision.employeeId)?.name)
      .filter((name): name is string => Boolean(name));
  return [...new Set(names)];
}

/** Where clause limiting the list to what the user may see: everything, their branch, or their own requests; null for no access. */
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
    const approvals = await prisma.approval_instances.findMany({
      where: { module: 'time_request', request_id: { in: requests.map(request => request.id) } },
      select: {
        id: true, request_id: true, status: true, version: true, flow_snapshot: true, decisions: true,
        participant_user_ids: true, requester_user_ids: true, module: true, employee_id: true,
      },
    });
    const approvalsByRequest = new Map(approvals.map(approval => [approval.request_id, approval]));
    const user = req.user!;
    return res.json({ success: true, data: requests.map(request => {
      const approval = approvalsByRequest.get(request.id);
      const state = approval?.status === 'pending' && request.status === 'pending' ? readApprovalState(approval) : null;
      const canDecide = Boolean(approval && state &&
        getApprovalDecisionRole(approval, state.snapshot, state.stage, { userId: user.id, employeeId: user.employeeId ?? null }));
      return {
        ...serialize(request),
        approval_instance_id: approval?.id ?? null,
        can_view_approval: canViewApproval(approval, user.id, access),
        approval_approver_names: approval ? approvalApproverNames(approval) : [],
        ...(approval && canDecide && { approval_decision_version: approval.version }),
      };
    }) });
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
    // Leave and holiday on that day, so the Browse dialog can show the same status as Attendance Logs.
    const [{ rows: [day] }, holidays] = await Promise.all([
      attachLeaveToRecords([{ employee_id: input.data.employeeId, date: input.data.date }], {
        employeeIds: [input.data.employeeId], from: input.data.date, to: input.data.date, branchId: employee.branch_id,
      }),
      loadHolidayDates(input.data.date, input.data.date, employee.branch_id),
    ]);
    return res.json({ success: true, data: {
      ...adjustmentSchedule(ctx, assignmentRules), leave: day?.leave ?? null, isHoliday: holidays.has(input.data.date),
    } });
  } catch (error) { next(error); }
});

/** Throws unless the user is a global Super Admin. */
async function requireApprovalSettingsAccess(req: Parameters<typeof getModuleAccess>[0]) {
  const access = await getModuleAccess(req, 'attendance');
  if (!access.global || !access.isSuperAdmin) throw new ForbiddenError('Only global Super Admins can manage Time Request approval settings');
}

const hrReviewerSettingKey = 'time_request_hr_reviewer_ids';
const reviewerIdsSchema = z.array(z.uuid()).max(50);

/** Employee ids saved as Time Request HR reviewers. */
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
async function notifyTimeRequestHrReviewers(request: { id: string; date: Date; branch_id: string | null }, outcome: string, actorUserId?: string) {
  try {
    const ids = await loadTimeRequestHrReviewers();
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
    const employee = await prisma.employees.findFirst({
      where: { id: fields.employee_id, deleted_at: null },
      select: { branch_id: true, reports_to: true },
    });
    if (!employee) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: input.data.employee_id, branchId: employee.branch_id }, { allowOwn: false });
    const { request, approvalId } = await prisma.$transaction(async tx => {
      const prepared = autoApprove ? null : await prepareRequestApproval(tx, {
        module: 'time_request', employeeId: fields.employee_id, branchId: fields.branch_id || employee.branch_id, creator: req.user!.id,
      });
      const approverId = fields.approver_id || employee.reports_to;
      if (!autoApprove && !prepared && (!approverId || approverId === fields.employee_id)) {
        throw new ValidationError('No supervisor or approver found for this employee');
      }
      const created = await tx.time_requests.create({ data: {
        ...fields, approver_id: autoApprove || prepared ? null : approverId,
        branch_id: fields.branch_id || employee.branch_id, date: new Date(`${fields.date}T00:00:00.000Z`),
        requested_time_in: time(fields.requested_time_in), requested_time_out: time(fields.requested_time_out),
        created_by: req.user!.id, status: autoApprove ? 'record' : 'pending',
        ...(autoApprove ? { approved_by: access.employeeId, approved_at: new Date() } : {}),
      }, include });
      if (autoApprove) await syncTimeRequestAttendance(tx, created, req.user?.email || 'Administrator');
      const approval = prepared ? await startRequestApproval(tx, prepared, created.id, {
        title: `Time adjustment for ${fields.date}`,
        fields: [{ label: 'Clock In', value: fields.requested_time_in || 'N/A' }, { label: 'Clock Out', value: fields.requested_time_out || 'N/A' }, { label: 'Reason', value: fields.reason }],
        ...(fields.attachment_url && { attachments: [{ name: fields.attachment_name || 'Attachment', url: fields.attachment_url }] }),
      }) : null;
      return { request: created, approvalId: approval?.id ?? null };
    });
    await audit(req, 'created', request, `${autoApprove ? 'Created, automatically approved and synced' : 'Created'} Time Request for employee on ${input.data.date} (${input.data.request_type})`);
    return res.status(201).json({ success: true, data: { ...serialize(request), approval_instance_id: approvalId, can_view_approval: Boolean(approvalId) } });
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
    const flow = await findRequestApproval(prisma, 'time_request', updated.id);
    return res.json({ success: true, data: {
      ...serialize(updated), approval_instance_id: flow?.id ?? null, can_view_approval: canViewApproval(flow, req.user!.id, access),
      approval_approver_names: flow ? approvalApproverNames(flow) : [],
    } });
  } catch (error) { next(error); }
});

/** Approve and apply an authorized request atomically. Super Admins may decide their own pending requests. */
router.post('/:id/approve', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
    const body = decisionRemark.safeParse(req.body ?? {});
    if (!body.success) throw new ValidationError('An approval reason is required (up to 4000 characters).');
    const request = await getRequest(parsed.data.id);
    if (await findRequestApproval(prisma, 'time_request', request.id)) throw new ConflictError('Open the approval flow to review this request');
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
    if (request.employee_id === access.employeeId && !access.isSuperAdmin) throw new ForbiddenError('Self-approval is not allowed');
    if (!access.global && !access.isSuperAdmin && !isAssignedReviewer(request, access.employeeId)) {
      throw new ForbiddenError('Only the assigned supervisor can approve this request');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const decisionDate = new Date();
      const claimed = await tx.time_requests.updateMany({
        where: { id: request.id, status: 'pending', deleted_at: null },
        data: { status: 'approved', approved_by: access.employeeId, approved_at: decisionDate, updated_at: decisionDate },
      });
      if (!claimed.count) throw new ConflictError('Time request was already decided or deleted');
      const current = await tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
      await syncTimeRequestAttendance(tx, current, req.user?.email || 'Administrator');
      return current;
    });
    await audit(req, 'updated', updated, `Approved Time Request and synced attendance. Remark: ${body.data.remark}`);
    await notifyTimeRequestHrReviewers(updated, 'approved', req.user?.id);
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
    if (await findRequestApproval(prisma, 'time_request', request.id)) throw new ConflictError('Open the approval flow to review this request');
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    if (request.status !== 'pending') throw new ConflictError(`Time request is already ${request.status}`);
    if (request.employee_id === access.employeeId && !access.isSuperAdmin) throw new ForbiddenError('Self-rejection is not allowed');
    if (!access.global && !access.isSuperAdmin && !isAssignedReviewer(request, access.employeeId)) {
      throw new ForbiddenError('Only the assigned supervisor can reject this request');
    }
    /**
     * Claim only an active pending request so rejection cannot overwrite another decision.
     */
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.time_requests.updateMany({ where: { id: request.id, status: 'pending', deleted_at: null }, data: { status: 'rejected', rejection_reason: body.data.reason, approved_by: access.employeeId, approved_at: new Date(), updated_at: new Date() } });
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
    if (await findRequestApproval(prisma, 'time_request', request.id)) {
      // Flow requests: the waiting step's approver or any CC may void; this closes the flow as cancelled.
      const actor = { userId: req.user!.id, employeeId: req.user!.employeeId ?? null };
      const updated = await prisma.$transaction(async (tx) => {
        const flow = await findRequestApproval(tx, 'time_request', request.id);
        if (!flow || flow.status !== 'pending') throw new ConflictError('Time request was already decided or deleted');
        const state = readApprovalState(flow);
        if (!getApprovalDecisionRole(flow, state.snapshot, state.stage, actor)) throw new ForbiddenError('Only an approver or CC of this request can void it');
        await applyApprovalDecisionToModule(tx, flow, actor, 'cancel', body.data.remark, req.user?.email || 'Employee', true);
        return tx.time_requests.findUniqueOrThrow({ where: { id: request.id }, include });
      });
      await audit(req, 'updated', updated, `Voided Time Request through the approval flow. Remark: ${body.data.remark}`);
      await notifyTimeRequestHrReviewers(updated, 'voided', req.user?.id);
      return res.json({ success: true, data: serialize(updated) });
    }
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    const isSupervisor = isAssignedReviewer(request, access.employeeId);
    if (!access.isSuperAdmin && (request.employee_id === access.employeeId || (!isSupervisor && !access.global))) {
      throw new ForbiddenError('Only an authorized reviewer can void this request');
    }
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.time_requests.updateMany({
        where: { id: request.id, status: 'pending', deleted_at: null },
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
 * Soft-delete an accessible request with a required reason; it goes to the Recycle Bin.
 * The status and any approval are left as they are, so a restore brings it back exactly as it was
 * (a pending request is still pending); approval decisions are refused while it is deleted.
 * Approved attendance changes remain in place.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const parsed = idParams.safeParse(req.params); if (!parsed.success) throw new ValidationError('Invalid time request ID');
    const body = z.object({ reason: z.string().trim().min(1).max(4000) }).strict().safeParse(req.body ?? {});
    if (!body.success) throw new ValidationError('A delete reason is required (up to 4000 characters).');
    const request = await getRequest(parsed.data.id);
    const access = await getModuleAccess(req, 'attendance');
    const ownPending = request.employee_id === access.employeeId && request.status === 'pending';
    if (!ownPending) assertRecordAccess(access, { employeeId: request.employee_id, branchId: request.branch_id }, { allowOwn: false });
    const reason = body.data.reason;
    await prisma.$transaction(async tx => {
      const deleted = await tx.time_requests.updateMany({
        where: { id: request.id, deleted_at: null },
        data: { deleted_at: new Date(), updated_at: new Date() },
      });
      if (!deleted.count) throw new ConflictError('This time request was already deleted');
      // time_requests has no deleted_by column: who deleted it and why live in this audit entry.
      await tx.audit_logs.create({ data: {
        module: 'attendance', action: 'deleted', entity_type: 'time_request', entity_id: request.id,
        actor_name: req.user?.email || 'Unknown', actor_role: req.user?.role || 'Staff', branch_id: request.branch_id,
        description: `Deleted Time Request: ${reason}`,
        metadata: { reason, status: request.status, date: request.date.toISOString().slice(0, 10), employee_id: request.employee_id },
      } });
    });
    return res.json({ success: true, data: { id: request.id } });
  } catch (error) { next(error); }
});

  }
}

export const timeRequestController = new TimeRequestController();


