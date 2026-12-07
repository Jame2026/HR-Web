
export interface ApprovalPolicyStep {
  id: string;
  step: number;
  flowType: string;
  approvalCondition?: string;
  conditionPrefix?: string;
  employeeId?: string;
  condition?: string;
}

export interface ApprovalDecision {
  stepId: string;
  employeeId: string;
}

export type ApprovalStageResult =
  | { state: 'invalid'; reason: string }
  | { state: 'complete' }
  | { state: 'pending'; step: number; eligibleStepIds: string[] };

type InvalidStageResult = Extract<ApprovalStageResult, { state: 'invalid' }>;
type ResolvedStage = { number: number; operator: string; resolved: Array<{ step: ApprovalPolicyStep; participants: string[] }> };

/** Steps that actually apply to a request of `leaveDays` days. CC entries never authorize a decision. */
export function selectActiveApprovalSteps<T extends ApprovalPolicyStep>(steps: T[], leaveDays?: number): T[] | InvalidStageResult {
  const active: T[] = [];
  for (const step of steps) {
    if (step.approvalCondition === 'CC' || step.conditionPrefix === 'CC') continue;
    if (step.condition && step.condition !== '>=0') {
      const threshold = /^>=\s*(\d+(?:\.\d+)?)$/.exec(step.condition.trim());
      if (!threshold || leaveDays === undefined || !Number.isFinite(leaveDays) || leaveDays < 0) {
        return { state: 'invalid', reason: 'Unsupported or unresolved leave condition' };
      }
      if (leaveDays < Number(threshold[1])) continue;
    }
    active.push(step);
  }
  if (!active.length) return { state: 'invalid', reason: 'No approval steps configured' };
  if (new Set(active.map((step) => step.id)).size !== active.length) return { state: 'invalid', reason: 'Duplicate approval step ID' };
  return active;
}

function resolveStages(active: ApprovalPolicyStep[], resolveParticipants: (step: ApprovalPolicyStep) => string[] | null): ResolvedStage[] | InvalidStageResult {
  const stageNumbers = [...new Set(active.map((step) => step.step))].sort((a, b) => a - b);
  const stages: ResolvedStage[] = [];
  for (const number of stageNumbers) {
    if (!Number.isInteger(number) || number < 1) return { state: 'invalid', reason: 'Invalid stage number' };
    const stage = active.filter((step) => step.step === number);
    const operators = new Set(stage.slice(1).map((step) => step.conditionPrefix || step.approvalCondition || 'AND'));
    if ([...operators].some((op) => op !== 'AND' && op !== 'OR') || operators.size > 1) {
      return { state: 'invalid', reason: 'Mixed or unsupported stage conditions' };
    }
    const operator = [...operators][0] || 'AND';
    const resolved = stage.map((step) => ({ step, participants: resolveParticipants(step) }));
    if (resolved.some((item) => !item.participants?.length)) return { state: 'invalid', reason: 'Approval step has no resolvable approver' };
    stages.push({ number, operator, resolved: resolved as Array<{ step: ApprovalPolicyStep; participants: string[] }> });
  }
  return stages;
}

export function evaluateApprovalStages(
  steps: ApprovalPolicyStep[],
  decisions: ApprovalDecision[],
  actorEmployeeId: string,
  resolveParticipants: (step: ApprovalPolicyStep) => string[] | null,
  leaveDays?: number,
): ApprovalStageResult {
  const active = selectActiveApprovalSteps(steps, leaveDays);
  if (!Array.isArray(active)) return active;
  const stages = resolveStages(active, resolveParticipants);
  if (!Array.isArray(stages)) return stages;
  for (const { number, operator, resolved } of stages) {
    const completed = resolved.filter(({ step, participants }) => decisions.some((decision) => decision.stepId === step.id && participants!.includes(decision.employeeId)));
    if (operator === 'OR' ? completed.length > 0 : completed.length === resolved.length) continue;
    return {
      state: 'pending', step: number,
      eligibleStepIds: resolved.filter(({ step, participants }) => participants!.includes(actorEmployeeId) && !completed.some((item) => item.step.id === step.id)).map(({ step }) => step.id),
    };
  }
  return { state: 'complete' };
}
