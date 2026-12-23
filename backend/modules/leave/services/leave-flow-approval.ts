import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import {
  findRequestApproval,
  prepareRequestApproval,
  readApprovalState,
  recordApprovalDecision,
  startRequestApproval,
  type Actor,
  type PreparedRequestApproval,
} from '../../approval-flows/services/approval-flow.service.js';
import { getApprovalDecisionRole } from '../../approval-flows/services/approval-decision.js';
import { notifyApprovalUsers } from '../../approval-flows/services/approval-notifications.js';
import { decodeLeaveText } from './leave-text.js';

type Tx = Prisma.TransactionClient;

export interface LeaveFlowRequester {
  employeeId: string;
  branchId: string | null;
  creatorUserId: string | null;
  days: number;
}

interface LeaveFlowSummarySource {
  id: string;
  leave_type: string | null;
  start_date: Date;
  end_date: Date;
  days: number | Prisma.Decimal;
  reason: string | null;
}

async function employeeDisplayName(tx: Tx, employeeId: string): Promise<string> {
  const employee = await tx.employees.findUnique({
    where: { id: employeeId }, select: { first_name: true, last_name: true, display_name: true },
  });
  return employee?.display_name?.trim() || [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || 'this employee';
}

export async function prepareLeaveFlowApproval(tx: Tx, requester: LeaveFlowRequester): Promise<PreparedRequestApproval> {
  const prepared = await prepareRequestApproval(tx, {
    module: 'leave',
    employeeId: requester.employeeId,
    branchId: requester.branchId,
    creator: requester.creatorUserId,
    leaveDays: requester.days,
  });
  if (prepared) return prepared;
  const name = await employeeDisplayName(tx, requester.employeeId);
  throw new ConflictError(`No approval flow is assigned for leave requests of ${name}. Ask an administrator to assign one in Approval Flows.`);
}

export function leaveRequestTitle(leave: Pick<LeaveFlowSummarySource, 'leave_type' | 'start_date' | 'end_date'>) {
  const words = (leave.leave_type || 'Leave').replaceAll('_', ' ').trim();
  const label = words.charAt(0).toUpperCase() + words.slice(1);
  const day = (value: Date) => value.toISOString().slice(0, 10).split('-').reverse().join('/');
  const start = day(leave.start_date);
  const end = day(leave.end_date);
  return `${/leave/i.test(label) ? label : `${label} leave`} · ${start === end ? start : `${start} – ${end}`}`;
}

export function startLeaveFlowApproval(tx: Tx, prepared: PreparedRequestApproval, leave: LeaveFlowSummarySource) {
  const leaveType = leave.leave_type || 'Leave';
  return startRequestApproval(tx, prepared, leave.id, {
    title: leaveRequestTitle(leave),
    fields: [
      { label: 'Leave Type', value: leaveType },
      { label: 'From Date', value: leave.start_date.toISOString().slice(0, 10) },
      { label: 'To Date', value: leave.end_date.toISOString().slice(0, 10) },
      { label: 'Days', value: String(Number(leave.days)) },
      { label: 'Reason', value: decodeLeaveText(leave.reason) ?? '' },
    ],
  });
}

export async function cancelLeaveFlowApproval(tx: Tx, leaveId: string, actor: Actor, remark: string): Promise<void> {
  const instance = await findRequestApproval(tx, 'leave', leaveId);
  if (!instance || instance.status !== 'pending') return;
  const mode = instance.requester_user_ids.includes(actor.userId) ? 'requester' : 'reviewerVoid';
  await recordApprovalDecision(tx, instance, actor, 'cancel', remark, mode);
}

export async function canDecideLeaveFlow(tx: Tx, leaveId: string, actor: Actor): Promise<boolean> {
  const instance = await findRequestApproval(tx, 'leave', leaveId);
  if (!instance || instance.status !== 'pending') return false;
  const { snapshot, stage } = readApprovalState(instance);
  return getApprovalDecisionRole(instance, snapshot, stage, actor) !== null;
}

export async function completeLeaveFlowApprovalByAdministrator(tx: Tx, leaveId: string, actor: Actor, remark: string): Promise<void> {
  const instance = await findRequestApproval(tx, 'leave', leaveId);
  if (!instance || instance.status !== 'pending') return;
  const { decisions } = readApprovalState(instance);
  const now = new Date();
  const saved = await tx.approval_instances.updateMany({
    where: { id: instance.id, version: instance.version, status: 'pending' },
    data: {
      status: 'approved',
      current_step: null,
      completed_at: now,
      version: { increment: 1 },
      decisions: [...decisions, {
        step: instance.current_step, userId: actor.userId, employeeId: actor.employeeId, action: 'approve', remark, at: now.toISOString(),
      }],
    },
  });
  if (!saved.count) throw new ConflictError('The approval changed. Refresh and try again.');
  await notifyApprovalUsers(tx, instance, instance.requester_user_ids, remark, 'Approved');
}

export async function hasLeaveFlowApproval(tx: Tx, leaveId: string): Promise<boolean> {
  return Boolean(await findRequestApproval(tx, 'leave', leaveId));
}

export async function leaveIdsReviewedBy(tx: Tx, userId: string): Promise<string[]> {
  const rows = await tx.approval_instances.findMany({
    where: { module: 'leave', participant_user_ids: { has: userId } },
    select: { request_id: true },
  });
  return rows.map((row) => row.request_id);
}
