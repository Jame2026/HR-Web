import type { Tx } from './approval-flow.types.js';
import type { ApprovalModule } from './approval-policy.js';
import { getApprovalDecisionRole, readApprovalState } from './approval-decision.js';

/** Approval fields a module list adds to each row, as the Time Request list does. */
export type ApprovalListFields = {
  /** Set when the user may open the approval review (participant, requester or Super Admin). */
  approval_instance_id: string | null;
  managed_by_global_approval: boolean;
  /** Who the request is waiting on, or who approved or rejected it once decided. */
  approval_approver_names: string[];
  /** Present only when the signed-in user can approve, reject or void the waiting step now. */
  approval_decision_version?: number;
};

type ApprovalRow = Parameters<typeof readApprovalState>[0] & Parameters<typeof getApprovalDecisionRole>[0] & {
  id: string; request_id: string; status: string; version: number;
  participant_user_ids: string[]; requester_user_ids: string[];
};

/** Names the people a request is waiting on, or everyone who approved or rejected it once decided. */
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

/**
 * Loads the approvals of a page of requests and returns each row's approval fields for this user.
 * Requests without an approval get `managed_by_global_approval: false` and no other data.
 */
export async function loadApprovalListFields(
  db: Tx, module: ApprovalModule, requestIds: string[],
  user: { userId: string; employeeId: string | null; isSuperAdmin: boolean; canReadRequests?: boolean },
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
    const canDecide = Boolean(state &&
      getApprovalDecisionRole(approval, state.snapshot, state.stage, { userId: user.userId, employeeId: user.employeeId }));
    const canView = user.isSuperAdmin || user.canReadRequests
      || approval.participant_user_ids.includes(user.userId) || approval.requester_user_ids.includes(user.userId);
    fields.set(approval.request_id, {
      approval_instance_id: canView ? approval.id : null,
      managed_by_global_approval: true,
      approval_approver_names: approverNames(approval),
      ...(canDecide && { approval_decision_version: approval.version }),
    });
  }
  return fields;
}
