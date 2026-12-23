import type { approval_instances } from '@prisma/client';
import { moduleLabels, moduleSchema, type FlowSnapshot } from '../policies/approval-policy.js';
import type { Tx } from '../types/approval-flow.types.js';

export function getCcUserIdsBetweenSteps(snapshot: FlowSnapshot, after = 0, before = Infinity) {
  return snapshot.stages
    .filter(stage => stage.mode === 'CC' && stage.number > after && stage.number < before)
    .flatMap(stage => stage.groups.flatMap(group => group.flatMap(person => person.userIds)));
}

export function describeApprovalRequest(instance: Pick<approval_instances, 'request_summary'>, fallback: string) {
  const summary = instance.request_summary as { title?: unknown; employeeName?: unknown } | null;
  const title = typeof summary?.title === 'string' && summary.title ? summary.title : fallback;
  return typeof summary?.employeeName === 'string' && summary.employeeName ? `${summary.employeeName} · ${title}` : title;
}

export async function notifyApprovalUsers(tx: Tx, instance: approval_instances, userIds: string[], message: string, title: string) {
  const recipients = [...new Set(userIds)];
  if (!recipients.length) return;
  await tx.notifications.createMany({ data: recipients.map(userId => ({
    title: `Approval Flow: ${moduleLabels[moduleSchema.parse(instance.module)]} · ${title}`,
    message, source: 'system', type: 'info', entity_id: instance.id, recipient_user_id: userId, branch_id: instance.branch_id,
  })) });
}
