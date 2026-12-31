import { z } from 'zod';

export const moduleSchema = z.enum(['overtime', 'time_request', 'leave', 'mission', 'asset_purchase', 'asset_repair', 'hiring_request', 'offer_letter']);
export const requestStartModules: ReadonlySet<string> = new Set(['overtime', 'time_request', 'asset_purchase', 'asset_repair', 'mission', 'leave', 'hiring_request', 'offer_letter']);
export type ApprovalModule = z.infer<typeof moduleSchema>;
export const moduleLabels: Record<ApprovalModule, string> = {
  overtime: 'Overtime',
  time_request: 'Time Request',
  leave: 'Leave Request',
  mission: 'Mission',
  asset_purchase: 'Asset Purchase',
  asset_repair: 'Asset Repair',
  hiring_request: 'Hiring Request',
  offer_letter: 'Offer Letter',
};

const reviewerOptions = {
  title: z.string().trim().max(120).optional(),
  minimumLeaveDays: z.number().nonnegative().optional(),
  displayInPrint: z.boolean().optional(),
};
const reviewerSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('supervisor'), ...reviewerOptions }),
  z.object({ type: z.literal('department_head'), ...reviewerOptions }),
  z.object({ type: z.literal('employee'), target: z.uuid(), ...reviewerOptions }),
  z.object({ type: z.literal('role'), target: z.string().regex(/^[1-9]\d{0,17}$/), ...reviewerOptions }),
]);

const stageSchema = z.object({
  number: z.int().positive().optional(),
  mode: z.enum(['AND', 'OR', 'CC']),
  reviewers: z.array(reviewerSchema).min(1).max(20),
}).strict();
export type FlowStage = z.infer<typeof stageSchema>;

export const flowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  steps: z.array(stageSchema).min(1).max(20)
    .refine(stages => stages.some(stage => stage.mode !== 'CC'), 'Add an approval step')
    .refine(stages => new Set(stages.map((stage, index) => stage.number ?? index + 1)).size === stages.length,
      'Reviewers with the same step number must be grouped together'),
  is_active: z.boolean(),
}).strict();

const scopeSchema = z.array(z.string().trim().min(1).max(200)).max(50);
const conditionScopeSchema = z.array(z.enum(['AND', 'OR'])).max(10);
export const assignmentSchema = z.object({
  flow_id: z.uuid(),
  module: moduleSchema,
  priority: z.number().int().min(1).max(10000),
  business_units: scopeSchema,
  sites: scopeSchema,
  departments: scopeSchema,
  positions: scopeSchema,
  employee_types: scopeSchema,
  approval_conditions: conditionScopeSchema.optional().transform((): ('AND' | 'OR')[] => []),
  is_active: z.boolean(),
}).strict();

const reviewerSnapshot = z.object({
  employeeId: z.uuid(),
  userIds: z.array(z.string()).min(1),
  name: z.string(),
  reviewerType: z.enum(['supervisor', 'department_head', 'employee', 'role']).optional(),
});
export const snapshotSchema = z.object({
  name: z.string(),
  orderedCc: z.literal(true).optional(),
  parallel: z.literal(true).optional(),
  stages: z.array(z.object({
    number: z.number().int(),
    mode: z.enum(['AND', 'OR', 'CC']),
    groups: z.array(z.array(reviewerSnapshot).min(1)).min(1),
  })).min(1),
});
export type FlowSnapshot = z.infer<typeof snapshotSchema>;
export const decisionSchema = z.object({
  step: z.number().int().nullable(),
  userId: z.string(),
  employeeId: z.string().nullable(),
  action: z.enum(['approve', 'reject', 'cancel']),
  remark: z.string(),
  at: z.string(),
  name: z.string().optional(),
});
export type FlowDecision = z.infer<typeof decisionSchema>;

export function listOpenApprovalStages(snapshot: FlowSnapshot, decisions: Pick<FlowDecision, 'action' | 'step' | 'userId'>[]) {
  return snapshot.stages.flatMap(stage => {
    if (stage.mode === 'CC') return [];
    const approved = new Set(decisions.filter(decision => decision.action === 'approve' && decision.step === stage.number).map(decision => decision.userId));
    const openGroups = stage.groups.filter(group => !group.some(person => person.userIds.some(userId => approved.has(userId))));
    if (stage.mode === 'AND' ? !openGroups.length : openGroups.length < stage.groups.length) return [];
    return [{ number: stage.number, groups: openGroups }];
  });
}

export function findPendingApprovalStage(snapshot: FlowSnapshot, decisions: Pick<FlowDecision, 'action' | 'step' | 'userId'>[]) {
  const open = listOpenApprovalStages(snapshot, decisions);
  if (!open.length) return null;
  const active = snapshot.parallel ? open : open.slice(0, 1);
  return {
    number: active[0].number,
    steps: active.map(stage => stage.number),
    userIds: [...new Set(active.flatMap(stage => stage.groups).flatMap(group => group.flatMap(person => person.userIds)))],
  };
}
