import type { approval_instances } from '@prisma/client';
import { moduleLabels, moduleSchema, type FlowSnapshot } from './approval-policy.js';
import type { Tx } from './approval-flow.types.js';

/** User ids of CC steps numbered between `after` and `before` (exclusive). */
export function getCcUserIdsBetweenSteps(snapshot: FlowSnapshot, after = 0, before = Infinity) {
  return snapshot.stages
    .filter(stage => stage.mode === 'CC' && stage.number > after && stage.number < before)
    .flatMap(stage => stage.groups.flatMap(group => group.flatMap(person => person.userIds)));
}

/** Sends one in-app notification per unique recipient about this approval. */
export async function notifyApprovalUsers(tx: Tx, instance: approval_instances, userIds: string[], message: string, title: string) {
  const recipients = [...new Set(userIds)];
  if (!recipients.length) return;
  await tx.notifications.createMany({ data: recipients.map(userId => ({
    title: `Approval Flow: ${moduleLabels[moduleSchema.parse(instance.module)]} · ${title}`,
    message, source: 'system', type: 'info', entity_id: instance.id, recipient_user_id: userId, branch_id: instance.branch_id,
  })) });
}
