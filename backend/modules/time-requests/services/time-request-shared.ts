import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import type { Request } from 'express';
import { getRequestAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import type { RequestAccess } from '../../../services/request-access-policy.js';
import { NotFoundError } from '../../../utils/http-error.js';
import { employeeDisplayName } from '../../approval-flows/repositories/approval-account-lookup.js';
import { readApprovalState } from '../../approval-flows/services/approval-flow.service.js';

export const idParams = z.object({ id: z.uuid() }).strict();
export const decisionRemark = z.object({ remark: z.string().trim().min(1).max(4000) }).strict();

export async function isTimeRequestWorkLocationAllowed(
  tx: Prisma.TransactionClient,
  employee: { id: string; branch_id: string | null; default_work_location_id: string | null },
  locationId: string,
  date: Date,
) {
  const location = await tx.work_locations.findFirst({
    where: { id: locationId, deleted_at: null }, select: { branch_id: true },
  });
  if (!location) return false;
  if (location.branch_id === employee.branch_id || locationId === employee.default_work_location_id) return true;
  return Boolean(await tx.attendance_records.findFirst({
    where: { employee_id: employee.id, date, work_location_id: locationId, deleted_at: null },
    select: { id: true },
  }));
}

export function isAssignedReviewer(request: {
  approver_id: string | null;
  employees_time_requests_employee_idToemployees: { reports_to: string | null };
}, employeeId: string | null) {
  return Boolean(employeeId && (
    request.approver_id === employeeId || request.employees_time_requests_employee_idToemployees.reports_to === employeeId
  ));
}

export const listFilters = z.object({ branchId: z.uuid().optional(), status: z.string().optional(), startDate: z.iso.date().optional(), endDate: z.iso.date().optional() }).strict();

type RequestTimesInput = {
  request_type: 'in' | 'out' | 'both';
  requested_time_in?: string | null;
  requested_time_out?: string | null;
};

function requestedTimesMatchType(data: RequestTimesInput) {
  if (data.request_type === 'in') return Boolean(data.requested_time_in) && !data.requested_time_out;
  if (data.request_type === 'out') return Boolean(data.requested_time_out) && !data.requested_time_in;
  return Boolean(data.requested_time_in || data.requested_time_out);
}

const clockTimePattern = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

export const requestInput = z.object({
  employee_id: z.uuid(),
  auto_approve: z.boolean().optional().default(false),
  branch_id: z.uuid().nullable().optional(),
  approver_id: z.uuid().nullable().optional(),
  date: z.iso.date(),
  request_type: z.enum(['in', 'out', 'both']),
  requested_time_in: z.string().regex(clockTimePattern).nullable().optional(),
  requested_time_out: z.string().regex(clockTimePattern).nullable().optional(),
  work_location_id: z.uuid().nullable().optional(),
  reason: z.string().trim().min(1).max(4000),
  remark: z.string().trim().max(4000).nullable().optional(),
  attachment_url: z.string().max(50000).nullable().optional(),
  attachment_name: z.string().max(1000).nullable().optional(),
}).refine(requestedTimesMatchType, { message: 'Requested times must match the request type' });

export const include = {
  employees_time_requests_employee_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true, department: true, division: true, role: true, position: true, site: true, employment_type: true, branch_id: true, reports_to: true, head_of_department_id: true, line_manager: true, head_of_department: true, employees: { select: { first_name: true, last_name: true, display_name: true } } } },
  employees_time_requests_approver_idToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true, avatar_url: true } },
  employees_time_requests_approved_byToemployees: { select: { id: true, first_name: true, last_name: true, display_name: true } },
  users: { select: { email: true, raw_user_meta_data: true } },
  branches: { select: { id: true, name: true } },
  work_locations: { select: { id: true, name: true } },
} as const;

export function time(value: string | null | undefined) {
  if (!value) return null;
  const timeValue = value.length === 5 ? `${value}:00` : value;
  return new Date(`1970-01-01T${timeValue}Z`);
}

export function serialize(request: any) {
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
    supervisor_name: employee?.employees ? employeeDisplayName(employee.employees) : null,
    approvers: request.employees_time_requests_approver_idToemployees,
    requester_name: employee?.display_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || 'Staff',
  };
}

export function timeRequestAuditData(req: any, action: 'created' | 'updated' | 'deleted', request: any, description: string) {
  return {
    module: 'attendance', action, entity_type: 'time_request', entity_id: request.id,
    actor_name: req.user?.email || 'Unknown', actor_role: req.user?.role || 'Staff',
    description, branch_id: request.branch_id,
  };
}

export async function audit(req: any, action: 'created' | 'updated' | 'deleted', request: any, description: string) {
  await prisma.audit_logs.create({ data: timeRequestAuditData(req, action, request, description) }).catch(() => undefined);
}

export async function getRequest(id: string) {
  const request = await prisma.time_requests.findFirst({ where: { id, deleted_at: null }, include });
  if (!request) throw new NotFoundError('Time request not found');
  return request;
}

export function canViewApproval(
  approval: { participant_user_ids: string[]; requester_user_ids: string[] } | null | undefined,
  userId: string, access: ModuleAccess,
) {
  return Boolean(approval && (access.isSuperAdmin || approval.participant_user_ids.includes(userId) || approval.requester_user_ids.includes(userId)));
}

export function approvalApproverNames(approval: Parameters<typeof readApprovalState>[0]) {
  const { snapshot, decisions, stage } = readApprovalState(approval);
  const people = snapshot.stages.flatMap(item => item.groups.flat());
  const names = stage
    ? people.filter(person => person.userIds.some(id => stage.userIds.includes(id))).map(person => person.name)
    : decisions.filter(decision => decision.action !== 'cancel')
      .map(decision => people.find(person => person.employeeId === decision.employeeId)?.name)
      .filter((name): name is string => Boolean(name));
  return [...new Set(names)];
}

export async function getTimeRequestAccess(req: Request): Promise<RequestAccess> {
  const [timeReqAccess, attendanceAccess] = await Promise.all([
    getRequestAccess(req, 'time-requests'),
    getRequestAccess(req, 'attendance'),
  ]);
  return {
    ...timeReqAccess,
    hasModule: timeReqAccess.hasModule || attendanceAccess.hasModule,
    global: timeReqAccess.global || attendanceAccess.global,
    isSuperAdmin: timeReqAccess.isSuperAdmin || attendanceAccess.isSuperAdmin,
    branchAdmin: timeReqAccess.branchAdmin || attendanceAccess.branchAdmin,
  };
}

export function canManageTimeRequest(access: RequestAccess, branchId: string | null) {
  return access.isSuperAdmin || Boolean(access.hasModule && access.branchAdmin && branchId && access.branchId === branchId);
}

export async function listScope(access: RequestAccess, userId: string, db: Prisma.TransactionClient = prisma): Promise<Prisma.time_requestsWhereInput> {
  if (access.isSuperAdmin) return {};
  const OR: Prisma.time_requestsWhereInput[] = [{ created_by: userId }];
  if (access.employeeId) OR.push({ employee_id: access.employeeId });
  if (access.hasModule && access.branchId) {
    if (access.branchAdmin) OR.push({ branch_id: access.branchId });
    else if (access.employeeId) OR.push({
      branch_id: access.branchId, OR: [
        { approver_id: access.employeeId },
        { employees_time_requests_employee_idToemployees: { OR: [
          { reports_to: access.employeeId }, { head_of_department_id: access.employeeId },
        ] } },
      ],
    });
  }
  const approvals = await db.approval_instances.findMany({
    where: { module: 'time_request', OR: [
      { participant_user_ids: { has: userId } }, { requester_user_ids: { has: userId } },
    ] }, select: { request_id: true },
    take: 1000,
  });
  if (approvals.length) OR.push({ id: { in: approvals.map(row => row.request_id) } });
  return { OR };
}
