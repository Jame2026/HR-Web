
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

export type ApprovalStageOperator = 'AND' | 'OR';
export interface ApprovalStageGroup<T extends ApprovalPolicyStep = ApprovalPolicyStep> {
  number: number;
  operator: ApprovalStageOperator;
  steps: T[];
}

type InvalidStageResult = Extract<ApprovalStageResult, { state: 'invalid' }>;
type ResolvedStage = { number: number; operator: ApprovalStageOperator; resolved: Array<{ step: ApprovalPolicyStep; participants: string[] }> };

function readStepOperator(step: ApprovalPolicyStep): ApprovalStageOperator | null {
  const op = step.conditionPrefix || step.approvalCondition || 'AND';
  return op === 'AND' || op === 'OR' ? op : null;
}

export function groupApprovalStages<T extends ApprovalPolicyStep>(active: T[]): ApprovalStageGroup<T>[] | InvalidStageResult {
  const stageNumbers = [...new Set(active.map((step) => step.step))].sort((a, b) => a - b);
  const stages: ApprovalStageGroup<T>[] = [];
  for (const number of stageNumbers) {
    if (!Number.isInteger(number) || number < 1) return { state: 'invalid', reason: 'Invalid stage number' };
    const bucket = active.filter((step) => step.step === number);
    const leadingOp = readStepOperator(bucket[0]);
    const innerOps = bucket.slice(1).map(readStepOperator);
    if (!leadingOp || innerOps.some((op) => op === null) || new Set(innerOps).size > 1) {
      return { state: 'invalid', reason: 'Mixed or unsupported stage conditions' };
    }
    const bucketOp = (innerOps[0] as ApprovalStageOperator | undefined) ?? null;
    if (stages.length > 0 && leadingOp === 'OR') {
      const prev = stages[stages.length - 1];
      if ((prev.steps.length > 1 && prev.operator !== 'OR') || (bucketOp !== null && bucketOp !== 'OR')) {
        return { state: 'invalid', reason: 'Mixed or unsupported stage conditions' };
      }
      prev.steps.push(...bucket);
      prev.operator = 'OR';
      continue;
    }
    stages.push({ number, operator: bucketOp ?? 'AND', steps: [...bucket] });
  }
  return stages;
}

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
  const grouped = groupApprovalStages(active);
  if (!Array.isArray(grouped)) return grouped;
  const stages: ResolvedStage[] = [];
  for (const { number, operator, steps } of grouped) {
    const resolved = steps.map((step) => ({ step, participants: resolveParticipants(step) ?? [] }));
    const missing = operator === 'OR'
      ? resolved.every((item) => item.participants.length === 0)
      : resolved.some((item) => item.participants.length === 0);
    if (missing) return { state: 'invalid', reason: 'Approval step has no resolvable approver' };
    stages.push({ number, operator, resolved });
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
