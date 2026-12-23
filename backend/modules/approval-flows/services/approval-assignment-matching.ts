import { reviewerSubjectSelect, type ReviewerSubject } from '../repositories/approval-account-lookup.js';
import { flowSchema, type ApprovalModule } from '../policies/approval-policy.js';
import type { Tx } from '../types/approval-flow.types.js';

function matchesScopeFilter(filters?: string[] | null, value?: string | null) {
  return !filters?.length || filters.some(filter => ['all', value?.trim().toLowerCase()].includes(filter.trim().toLowerCase()));
}

export async function findMatchingApprovalAssignment(tx: Tx, input: {
  module: ApprovalModule; employeeId: string | null; businessUnit?: string | null;
}) {
  const [assignments, subject] = await Promise.all([
    loadActiveAssignments(tx, input.module),
    input.employeeId ? tx.employees.findFirst({
      where: { id: input.employeeId, deleted_at: null }, select: reviewerSubjectSelect,
    }) : null,
  ]);
  if (!assignments.length) return null;
  const assignment = selectApprovalAssignment(assignments, subject, input.businessUnit);
  return assignment ? { assignment, subject } : null;
}

export function loadActiveAssignments(tx: Tx, module: ApprovalModule) {
  return tx.approval_flow_assignments.findMany({
    where: { module, is_active: true, flow: { is_active: true } }, include: { flow: true }, orderBy: { priority: 'asc' },
  });
}

export function selectApprovalAssignment(
  assignments: Awaited<ReturnType<typeof loadActiveAssignments>>, subject: ReviewerSubject | null, businessUnit?: string | null,
) {
  const requiresAll = subject?.leave_approval_condition?.trim().toUpperCase() === 'AND';
  const employeeCondition = requiresAll ? 'AND' : 'OR';
  const scoped = assignments.filter(item =>
    matchesScopeFilter(item.business_units, businessUnit ?? subject?.bu_full_name) && matchesScopeFilter(item.sites, subject?.site) &&
    matchesScopeFilter(item.departments, subject?.department) && matchesScopeFilter(item.positions, subject?.position) &&
    matchesScopeFilter(item.employee_types, subject?.employment_type));
  return scoped.find(item => !subject ||
    [null, employeeCondition].includes(flowConditionFromSteps(item.flow.steps))) ?? scoped[0];
}

function flowConditionFromSteps(steps: unknown): 'AND' | 'OR' | null {
  const parsed = flowSchema.shape.steps.safeParse(steps);
  if (!parsed.success) return null;
  const modes = new Set(parsed.data.flatMap(step => step.mode === 'CC' ? [] : [step.mode]));
  return modes.size === 1 ? [...modes][0] as 'AND' | 'OR' : null;
}
