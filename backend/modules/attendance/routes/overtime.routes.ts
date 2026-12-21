import { Router, type Request } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { canReadRequests, notifyRequestCc } from '../../approval-flows/services/request-access.js';
import { authorizeAttendanceEmployee, getAttendanceScope } from '../../../middleware/guards/attendance-access.middleware.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { loadApprovalListFields } from '../../approval-flows/services/approval-list-fields.js';
import { calcOvertimeHours } from '../../../services/overtime-hours.js';
import { cacheService } from '../../../services/cache.service.js';
import { isLineSupervisor, voidOvertime } from '../services/overtime-void.js';
import { attendanceOperationsService } from '../services/attendance-operations.service.js';

import { prisma } from '../../../config/database.js';
import { findRequestApproval, prepareRequestApproval, startRequestApproval } from '../../approval-flows/services/approval-flow.service.js';

const router = Router();

function overtimeEmployeeScope(scope: Awaited<ReturnType<typeof getAttendanceScope>>) {
  if (scope.global) return {};
  if (scope.branchView && scope.branchId) return { branch_id: scope.branchId };
  if (scope.employeeId) return { OR: [{ id: scope.employeeId }, { reports_to: scope.employeeId }, { line_manager: scope.employeeId }] };
  return { id: '00000000-0000-0000-0000-000000000000' };
}

function overtimeTime(value: string) {
  const time = value.length === 5 ? `${value}:00` : value;
  return new Date(`1970-01-01T${time}Z`);
}

function creatorName(metadata: unknown) {
  if (!metadata || typeof metadata !== 'object') return null;
  const profile = metadata as Record<string, unknown>;
  for (const value of [profile.display_name, profile.full_name, profile.name]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

router.get('/overtime', async (req, res, next) => {
  try {
    const parsed = z.object({ branchId: z.uuid().optional(), employeeId: z.uuid().optional() }).strict().safeParse(req.query);
    if (!parsed.success) throw new ValidationError('Invalid overtime filters');
    const input = parsed.data;
    const scope = await getAttendanceScope(req);
    const extended = await canReadRequests(prisma, 'overtime', scope.employeeId);
    if (!extended && input.branchId && !scope.global && input.branchId !== scope.branchId) throw new ForbiddenError('Overtime access to another branch is not permitted');
    if (!extended && input.employeeId) await authorizeAttendanceEmployee(req, input.employeeId, false);
    const employeeScope = extended ? {} : overtimeEmployeeScope(scope);
    const rows = await prisma.overtime_records.findMany({
      where: { deleted_at: null, ...(input.employeeId ? { employee_id: input.employeeId } : {}),
        ...((scope.global || extended) && input.branchId ? { branch_id: input.branchId } : {}),
        employees_overtime_records_employee_idToemployees: employeeScope },
      orderBy: [{ from_date: 'desc' }, { created_at: 'desc' }], take: 500,
      include: {
        employees_overtime_records_employee_idToemployees: { select: {
          id: true, first_name: true, last_name: true, display_name: true, full_name: true, department: true,
          role: true, avatar_url: true, branch_id: true, reports_to: true, line_manager: true,
          branches: { select: { id: true, name: true } },
        } },
        employees_overtime_records_approved_byToemployees: { select: { first_name: true, last_name: true, display_name: true } },
        users: { select: { raw_user_meta_data: true } },
      },
    });
    if (!rows.length) return res.json({ success: true, data: [] });
    const access = await getModuleAccess(req, 'attendance');
    const approvals = await loadApprovalListFields(prisma, 'overtime', rows.map(row => row.id), {
      userId: req.user!.id, employeeId: access.employeeId, canReadRequests: extended, isSuperAdmin: Boolean(access.isSuperAdmin),
    });
    return res.json({ success: true, data: rows.map(row => {
      const {
        employees_overtime_records_employee_idToemployees: employee,
        employees_overtime_records_approved_byToemployees: approver,
        users, ...record
      } = row;
      const approval = approvals.get(record.id);
      const own = record.employee_id === access.employeeId;
      const pending = record.status === 'pending';
      const canManage = canAccessRecord(access, {
        employeeId: record.employee_id, branchId: employee?.branch_id,
      }, { allowOwn: false });
      const canReview = approval
        ? Boolean(approval.approval_instance_id && approval.approval_decision_version !== undefined)
        : canManage;
      const canVoid = approval ? canReview : isLineSupervisor(employee, access.employeeId);
      const { reports_to, line_manager, ...profile } = employee;
      return {
        ...record, employees: profile, overtime_hours: Number(record.overtime_hours),
        // The existing decision reason column stores either a rejection or a void reason.
        rejection_reason: record.status === 'voided' ? null : record.rejection_reason,
        void_reason: record.status === 'voided' ? record.rejection_reason : null,
        from_date: record.from_date.toISOString().slice(0, 10), to_date: record.to_date.toISOString().slice(0, 10),
        time_in: record.time_in.toISOString().slice(11, 19), time_out: record.time_out.toISOString().slice(11, 19),
        can_decide: pending && !own && canReview,
        can_void: pending && !own && canVoid,
        can_delete: !(pending && approval) && (canManage || (pending && own)),
        creator_name: creatorName(users?.raw_user_meta_data),
        approver,
        managed_by_global_approval: Boolean(approval),
        approval_instance_id: approval?.approval_instance_id ?? null,
        approval_decision_version: approval?.approval_decision_version,
      };
    }) });
  } catch (error) { next(error); }
});

const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/);
const overtimeCreateSchema = z.object({
  mode: z.enum(['direct', 'request', 'request_for']).optional(),
  employee_id: z.uuid(),
  overtime_type: z.string().trim().min(1).max(100),
  from_date: z.iso.date(), to_date: z.iso.date(),
  time_in: clockTime, time_out: clockTime,
  break_minutes: z.number().int().min(0).max(1440).default(0),
  reason: z.string().trim().min(1).max(2000),
  remark: z.string().trim().max(2000).nullable().optional(),
  attachment_url: z.string().max(2048).regex(/^(https?:\/\/|\/(?!\/))/, 'Attachment must be an http(s) URL or a site path').nullable().optional(),
  attachment_name: z.string().max(255).nullable().optional(),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  approver_employee_id: z.uuid().nullable().optional(),
  approval_date: z.iso.date().nullable().optional(),
  rejection_reason: z.string().trim().max(2000).nullable().optional(),
}).strict().refine((value) => value.from_date <= value.to_date, { message: 'from_date must not be after to_date', path: ['to_date'] });
const overtimeStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejection_reason: z.string().trim().max(2000).nullable().optional(),
}).strict();

async function auditOvertime(req: Request, action: 'created' | 'updated' | 'deleted', recordId: string, branchId: string | null, details: string) {
  await attendanceOperationsService.auditOvertime({
    module: 'attendance', action, entity_type: 'overtime_records', entity_id: recordId, branch_id: branchId,
    actor_name: req.user?.email, description: details, metadata: { summary: details }, created_at: new Date(),
  });
}

async function loadOvertime(id: string) {
  const record = await attendanceOperationsService.findFirst('overtime_records', {
    where: { id, deleted_at: null },
    include: { employees_overtime_records_employee_idToemployees: { select: { branch_id: true } } },
  });
  if (!record) throw new NotFoundError('Overtime request not found');
  return { ...record, branchId: record.employees_overtime_records_employee_idToemployees?.branch_id ?? null };
}

router.post('/overtime', validateBody(overtimeCreateSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof overtimeCreateSchema>;
    const access = await getModuleAccess(req, 'attendance');
    const isOwn = input.employee_id === access.employeeId;
    const target = await attendanceOperationsService.findFirst('employees', { where: { id: input.employee_id, deleted_at: null }, select: { branch_id: true } });
    if (!target) throw new NotFoundError('Employee not found');
    assertRecordAccess(access, { employeeId: input.employee_id, branchId: target.branch_id }, { allowOwn: true });
    if (isOwn && input.status !== 'pending') throw new ForbiddenError('Employees may only submit pending overtime requests');
    if (input.mode === 'request' && !isOwn) throw new ForbiddenError('Self requests must be for your own employee record');
    const needsFlow = input.mode === 'request' || input.mode === 'request_for' || (isOwn && !access.hasModule);
    if (needsFlow && (input.status !== 'pending' || input.approver_employee_id || input.approval_date || input.rejection_reason)) {
      throw new ValidationError('Overtime requests must start pending without a decision');
    }
    const from = new Date(`${input.from_date}T00:00:00.000Z`);
    const to = new Date(`${input.to_date}T00:00:00.000Z`);
    const timeIn = overtimeTime(input.time_in);
    const timeOut = overtimeTime(input.time_out);
    const hours = calcOvertimeHours(input.from_date, input.to_date, input.time_in, input.time_out, input.break_minutes);
    const created = await prisma.$transaction(async tx => {
      const prepared = needsFlow ? await prepareRequestApproval(tx, {
        module: 'overtime', employeeId: input.employee_id, branchId: target.branch_id, creator: req.user!.id,
      }) : null;
      if (needsFlow && !prepared) throw new ConflictError('No overtime approval flow is assigned to this employee');
      const saved = await tx.overtime_records.create({
        data: {
          employee_id: input.employee_id, overtime_type: input.overtime_type,
          from_date: from, to_date: to, time_in: timeIn, time_out: timeOut,
          break_minutes: input.break_minutes, overtime_hours: hours,
          reason: input.reason, remark: input.remark ?? null,
          attachment_url: input.attachment_url ?? null, attachment_name: input.attachment_name ?? null,
          status: input.status, approved_by: input.approver_employee_id ?? null,
          approved_at: input.approval_date ? new Date(`${input.approval_date}T00:00:00.000Z`) : null,
          rejection_reason: input.rejection_reason ?? null, branch_id: target.branch_id,
          created_at: new Date(), updated_at: new Date(),
        },
      });
      if (prepared) {
        await startRequestApproval(tx, prepared, saved.id, {
          title: 'Overtime Request',
          fields: [
            { label: 'Overtime Type', value: input.overtime_type },
            { label: 'Dates', value: input.from_date + ' - ' + input.to_date },
            { label: 'Time', value: input.time_in + ' - ' + input.time_out },
            { label: 'Break minutes', value: String(input.break_minutes) },
            { label: 'Hours', value: String(hours) },
            { label: 'Reason', value: input.reason },
            ...(input.remark ? [{ label: 'Remark', value: input.remark }] : []),
          ],
          attachments: input.attachment_url ? [{ name: input.attachment_name || 'Attachment', url: input.attachment_url }] : [],
        });
      } else {
        await notifyRequestCc(tx, 'overtime', saved.id, target.branch_id, input.status, [req.user!.id]);
      }
      return saved;
    });
    await auditOvertime(req, 'created', created.id, target.branch_id, `Created overtime request for employee ${input.employee_id} (${hours}h)`);
    return res.status(201).json({ success: true, data: { ...created, overtime_hours: hours } });
  } catch (error) { next(error); }
});

const voidSchema = z.object({
  remark: z.string().trim().min(1).max(2000),
  version: z.number().int().nonnegative().optional(),
}).strict();

router.post('/overtime/:id/void', validateBody(voidSchema), async (req, res, next) => {
  try {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) throw new ValidationError('Invalid overtime ID');
    const scope = await getAttendanceScope(req);
    await voidOvertime({
      id: id.data, actor: { userId: req.user!.id, employeeId: scope.employeeId ?? null },
      actorName: req.user!.email || 'Employee', employeeScope: overtimeEmployeeScope(scope),
      remark: req.body.remark, version: req.body.version,
    });
    cacheService.invalidatePrefix('attendance:');
    cacheService.invalidatePrefix('http:');
    return res.json({ success: true, data: { id: id.data, status: 'voided' } });
  } catch (error) { next(error); }
});

router.post('/overtime/:id/status', validateBody(overtimeStatusSchema), async (req, res, next) => {
  try {
    const input = req.body as z.infer<typeof overtimeStatusSchema>;
    const record = await loadOvertime((req.params.id as string));
    const access = await getModuleAccess(req, 'attendance');
    assertRecordAccess(access, { employeeId: record.employee_id, branchId: record.branchId }, { allowOwn: false });
    if (record.employee_id === access.employeeId) throw new ForbiddenError('Self-approval is not allowed');
    if (record.status !== 'pending') throw new ConflictError(`Overtime request is already ${record.status}`);
    if (await findRequestApproval(prisma, 'overtime', record.id)) {
      throw new ConflictError('Review this overtime request through Approval Flows');
    }
    // Conditional update so two approvers acting at once cannot both succeed.
    const { count } = await attendanceOperationsService.updateMany('overtime_records', {
      where: { id: record.id, status: 'pending', deleted_at: null },
      data: input.status === 'approved'
        ? { status: 'approved', approved_by: access.employeeId, approved_at: new Date(), rejection_reason: null, updated_at: new Date() }
        : { status: 'rejected', rejection_reason: input.rejection_reason || null, updated_at: new Date() },
    });
    if (!count) throw new ConflictError('Overtime request was decided by someone else');
    await notifyRequestCc(prisma, 'overtime', record.id, record.branchId, input.status, [req.user!.id]);
    await auditOvertime(req, 'updated', record.id, record.branchId, `Updated overtime request #${record.id} to ${input.status}`);
    return res.json({ success: true, data: { id: record.id, status: input.status } });
  } catch (error) { next(error); }
});

router.delete('/overtime/:id', async (req, res, next) => {
  try {
    const record = await loadOvertime((req.params.id as string));
    const access = await getModuleAccess(req, 'attendance');
    const ownPending = record.employee_id === access.employeeId && record.status === 'pending';
    if (!ownPending) assertRecordAccess(access, { employeeId: record.employee_id, branchId: record.branchId }, { allowOwn: false });
    if (record.status === 'pending' && await findRequestApproval(prisma, 'overtime', record.id)) {
      throw new ConflictError('Cancel this overtime request through Approval Flows before deleting it');
    }
    await attendanceOperationsService.update('overtime_records', { where: { id: record.id }, data: { deleted_at: new Date(), updated_at: new Date() } });
    await auditOvertime(req, 'deleted', record.id, record.branchId, `Deleted overtime request #${record.id}`);
    return res.json({ success: true, data: { id: record.id } });
  } catch (error) { next(error); }
});

export const overtimeRoutes = router;
