import type { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { getRequestAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canFileForEmployee } from '../../../services/request-access-policy.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { employeeDisplayName } from '../../approval-flows/repositories/approval-account-lookup.js';
import { exportApprovalReviewers } from '../../approval-flows/services/approval-export-reviewers.js';
import { getApprovalDecisionRole, readApprovalState } from '../../approval-flows/services/approval-flow.service.js';
import { canReadRequests } from '../../approval-flows/services/request-access.js';
import { attachLeaveToRecords, loadHolidayDates } from '../../attendance/services/attendance-leave-calendar.js';
import { loadAttendanceDay } from '../../attendance/services/self-attendance-context.js';
import { adjustmentSchedule } from '../services/time-request-calculation.js';
import { approvalApproverNames, canViewApproval, include, listFilters, listScope, serialize } from '../services/time-request-shared.js';
import { legacyTimeRequestVoids } from '../services/time-request-voids.js';

const creationMetadata = z.object({
  original_punches: z.object({ in: z.string().nullable(), out: z.string().nullable() }),
  direct_approver_role: z.enum(['supervisor', 'department_head']).nullable(),
});

const decisionPrefixes = ['Approved Time Request and synced attendance. Remark: ', 'Voided Time Request. Remark: '];

function isClientAuditLog(metadata: unknown) {
  return Boolean(metadata && typeof metadata === 'object' && (metadata as Record<string, unknown>).source === 'client');
}

function applyAuditLogEntry(
  record: Partial<z.infer<typeof creationMetadata>> & { decision_remark?: string },
  log: { action: string; description: string | null; metadata: unknown },
) {
  if (log.action === 'created') {
    const parsed = creationMetadata.safeParse(log.metadata);
    if (parsed.success) Object.assign(record, parsed.data);
    return;
  }
  const prefix = decisionPrefixes.find(value => log.description?.startsWith(value));
  if (prefix) record.decision_remark = log.description?.slice(prefix.length);
}

async function loadReportHistory(ids: string[]) {
  const history = new Map<string, Partial<z.infer<typeof creationMetadata>> & { decision_remark?: string }>();
  if (!ids.length) return history;
  const logs = await prisma.audit_logs.findMany({
    where: {
      module: 'attendance', entity_type: 'time_request', entity_id: { in: ids },
      OR: [{ action: 'created' }, ...decisionPrefixes.map(startsWith => ({ action: 'updated', description: { startsWith } }))],
    },
    select: { entity_id: true, action: true, description: true, metadata: true },
    orderBy: { created_at: 'asc' },
  });
  for (const log of logs) {
    if (!log.entity_id || isClientAuditLog(log.metadata)) continue;
    const record = history.get(log.entity_id) ?? {};
    applyAuditLogEntry(record, log);
    history.set(log.entity_id, record);
  }
  return history;
}

function dateRangeWhere(startDate?: string, endDate?: string) {
  return {
    ...(startDate ? { gte: new Date(`${startDate}T00:00:00.000Z`) } : {}),
    ...(endDate ? { lte: new Date(`${endDate}T00:00:00.000Z`) } : {}),
  };
}

function buildListWhere(
  scope: Record<string, unknown>,
  input: z.infer<typeof listFilters>,
  isGlobal: boolean,
) {
  const where: Record<string, unknown> = { deleted_at: null, ...scope };
  if (input.branchId && isGlobal) where.branch_id = input.branchId;
  if (input.status && input.status !== 'all') {
    where.status = input.status === 'voided' ? { in: ['voided', 'cancelled'] } : input.status;
  }
  if (input.startDate || input.endDate) where.date = dateRangeWhere(input.startDate, input.endDate);
  return where;
}

async function loadListExtras(ids: string[], headIds: string[]) {
  const [heads, history, approvals] = await Promise.all([
    headIds.length ? prisma.employees.findMany({
      where: { id: { in: headIds }, deleted_at: null },
      select: { id: true, first_name: true, last_name: true, display_name: true },
    }) : [],
    loadReportHistory(ids),
    prisma.approval_instances.findMany({
      where: { module: 'time_request', request_id: { in: ids } },
      select: {
        created_at: true, id: true, request_id: true, status: true, version: true, flow_snapshot: true, decisions: true,
        participant_user_ids: true, requester_user_ids: true, module: true, employee_id: true,
      },
    }),
  ]);
  return {
    headNames: new Map(heads.map(head => [head.id, employeeDisplayName(head)])),
    history,
    approvalsByRequest: new Map(approvals.map(approval => [approval.request_id, approval])),
  };
}

export function registerTimeRequestReadRoutes(router: Router) {
  router.get('/', async (req, res, next) => {
    try {
      const input = listFilters.safeParse(req.query);
      if (!input.success) throw new ValidationError('Invalid time-request filters');
      const access = await getRequestAccess(req, 'attendance');
      const extended = await canReadRequests(prisma, 'time_request', access.employeeId);
      const scope = extended ? {} : await listScope(access, req.user!.id);
      const where = buildListWhere(scope, input.data, access.global);
      const rows = await prisma.time_requests.findMany({ where, include, orderBy: { created_at: 'desc' }, take: 500 });
      const voids = await legacyTimeRequestVoids(rows.filter(row => row.status === 'cancelled').map(row => row.id));
      const status = input.data.status;
      const requests = rows.map(row => voids.has(row.id) ? { ...row, status: 'voided' } : row)
        .filter(row => !status || status === 'all' || row.status === status);
      const ids = requests.map(request => request.id);
      const headIds = [...new Set(requests.flatMap(request => {
        const id = request.employees_time_requests_employee_idToemployees.head_of_department_id;
        return id ? [id] : [];
      }))];
      const { headNames, history, approvalsByRequest } = await loadListExtras(ids, headIds);
      const user = req.user!;
      res.set('Cache-Control', 'private, no-store');
      return res.json({ success: true, data: requests.map(request => {
        const approval = approvalsByRequest.get(request.id);
        const state = approval?.status === 'pending' && request.status === 'pending' ? readApprovalState(approval) : null;
        const canDecide = Boolean(approval && state &&
          getApprovalDecisionRole(approval, state.snapshot, state.stage, { userId: user.id, employeeId: user.employeeId ?? null }));
        const canReadReview = extended || canViewApproval(approval, user.id, access);
        return {
          ...serialize(request),
          department_head_name: headNames.get(request.employees_time_requests_employee_idToemployees.head_of_department_id ?? '') ?? null,
          ...history.get(request.id),
          ...(approval && request.status === 'approved' && {
            decision_remark: canReadReview ? readApprovalState(approval).decisions.at(-1)?.remark : undefined,
          }),
          export_approvals: approval && (canReadReview || request.employee_id === access.employeeId)
            ? exportApprovalReviewers(approval, request.employees_time_requests_employee_idToemployees, canReadReview)
            : undefined,
          approval_instance_id: approval?.id ?? null,
          can_view_approval: canReadReview,
          approval_approver_names: approval ? approvalApproverNames(approval) : [],
          ...(approval && canDecide && { approval_decision_version: approval.version }),
        };
      }) });
    } catch (error) { next(error); }
  });

  router.get('/schedule', async (req, res, next) => {
    try {
      const input = z.object({ employeeId: z.uuid(), date: z.iso.date() }).safeParse(req.query);
      if (!input.success) throw new ValidationError('Invalid schedule filters');
      const { employeeId, date } = input.data;
      const access = await getRequestAccess(req, 'attendance');
      const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true, reports_to: true, head_of_department_id: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      if (!canFileForEmployee(access, employee)) throw new ForbiddenError('Schedule access denied');
      const attendance = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: new Date(`${date}T00:00:00Z`), deleted_at: null }, select: { work_location_id: true } });
      const { ctx, assignmentRules } = await loadAttendanceDay(employeeId, date, prisma, attendance?.work_location_id);
      const [{ rows: [day] }, holidays] = await Promise.all([
        attachLeaveToRecords([{ employee_id: employeeId, date }], { employeeIds: [employeeId], from: date, to: date, branchId: employee.branch_id }),
        loadHolidayDates(date, date, employee.branch_id),
      ]);
      res.set('Cache-Control', 'private, no-store');
      return res.json({ success: true, data: {
        ...adjustmentSchedule(ctx, assignmentRules), leave: day?.leave ?? null, isHoliday: holidays.has(date),
      } });
    } catch (error) { next(error); }
  });
}
