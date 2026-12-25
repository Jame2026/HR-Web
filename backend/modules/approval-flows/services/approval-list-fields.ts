import type { Tx } from '../types/approval-flow.types.js';
import { listOpenApprovalStages, type ApprovalModule } from '../policies/approval-policy.js';
import { getApprovalDecisionRole, readApprovalState } from './approval-decision.js';

export type ApprovalListFields = {
  approval_instance_id: string | null;
  managed_by_global_approval: boolean;
  approval_approver_names: string[];
  approval_waiting_names: string[];
  approval_decision_version?: number;
};

type ApprovalRow = Parameters<typeof readApprovalState>[0] & Parameters<typeof getApprovalDecisionRole>[0] & {
  id: string; request_id: string; status: string; version: number;
  participant_user_ids: string[]; requester_user_ids: string[];
};

function approverNames(approval: ApprovalRow): string[] {
  const { snapshot, decisions, stage } = readApprovalState(approval);
  const people = snapshot.stages.flatMap(item => item.groups.flat());
  const names = stage
    ? people.filter(person => person.userIds.some(id => stage.userIds.includes(id))).map(person => person.name)
    : decisions.filter(decision => decision.action !== 'cancel')
      .map(decision => people.find(person => person.employeeId === decision.employeeId)?.name)
      .filter((name): name is string => Boolean(name));
  return [...new Set(names)];
}

export function waitingApproverNames(approval: Parameters<typeof readApprovalState>[0]): string[] {
  if (approval.status !== 'pending') return [];
  const { snapshot, decisions } = readApprovalState(approval);
  const people = listOpenApprovalStages(snapshot, decisions).flatMap(stage => stage.groups.flat());
  return [...new Set(people.map(person => person.name))];
}

export async function loadApprovalListFields(
  db: Tx, module: ApprovalModule, requestIds: string[],
  user: { userId: string; employeeId: string | null; isSuperAdmin: boolean; canReadRequests?: boolean; decidesAll?: boolean },
): Promise<Map<string, ApprovalListFields>> {
  const approvals = requestIds.length ? await db.approval_instances.findMany({
    where: { module, request_id: { in: requestIds } },
    select: {
      id: true, request_id: true, status: true, version: true, flow_snapshot: true, decisions: true,
      participant_user_ids: true, requester_user_ids: true, module: true, employee_id: true,
    },
  }) : [];
  const fields = new Map<string, ApprovalListFields>();
  for (const approval of approvals as unknown as ApprovalRow[]) {
    const state = approval.status === 'pending' ? readApprovalState(approval) : null;
    const decidesAny = user.decidesAll && approval.employee_id !== user.employeeId;
    const canDecide = Boolean(state && (decidesAny ||
      getApprovalDecisionRole(approval, state.snapshot, state.stage, { userId: user.userId, employeeId: user.employeeId })));
    const canView = user.isSuperAdmin || user.canReadRequests
      || approval.participant_user_ids.includes(user.userId) || approval.requester_user_ids.includes(user.userId);
    fields.set(approval.request_id, {
      approval_instance_id: canView ? approval.id : null,
      managed_by_global_approval: true,
      approval_approver_names: approverNames(approval),
      approval_waiting_names: waitingApproverNames(approval),
      ...(canDecide && { approval_decision_version: approval.version }),
    });
  }
  return fields;
}
