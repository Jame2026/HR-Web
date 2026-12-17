import { reviewerSubjectSelect, type ReviewerSubject } from './approval-account-lookup.js';
import { flowSchema, type ApprovalModule } from './approval-policy.js';
import type { Tx } from './approval-flow.types.js';

/** True when the filter is empty, contains "All", or contains the value (case-insensitive). */
function matchesScopeFilter(filters?: string[] | null, value?: string | null) {
  return !filters?.length || filters.some(filter => ['all', value?.trim().toLowerCase()].includes(filter.trim().toLowerCase()));
}

/** Finds the active assignment for a module and employee: scope filters first, then the flow whose step modes (AND/OR) match the employee's approval condition, then the lowest Order. */
export async function findMatchingApprovalAssignment(tx: Tx, input: {
  module: ApprovalModule; employeeId: string | null; businessUnit?: string | null;
}) {
  const assignments = await loadActiveAssignments(tx, input.module);
  if (!assignments.length) return null;
  const subject = input.employeeId ? await tx.employees.findFirst({
    where: { id: input.employeeId, deleted_at: null }, select: reviewerSubjectSelect,
  }) : null;
  const assignment = selectApprovalAssignment(assignments, subject, input.businessUnit);
  return assignment ? { assignment, subject } : null;
}

/** Team notices reuse the same ordered assignments for every employee in a submission. */
export function loadActiveAssignments(tx: Tx, module: ApprovalModule) {
  return tx.approval_flow_assignments.findMany({
    where: { module, is_active: true, flow: { is_active: true } }, include: { flow: true }, orderBy: { priority: 'asc' },
  });
}

export function selectApprovalAssignment(
  assignments: Awaited<ReturnType<typeof loadActiveAssignments>>, subject: ReviewerSubject | null, businessUnit?: string | null,
) {
  const employeeCondition = subject ? (subject.leave_approval_condition?.trim().toUpperCase() === 'AND' ? 'AND' : 'OR') : null;
  const scoped = assignments.filter(item =>
    matchesScopeFilter(item.business_units, businessUnit ?? subject?.bu_full_name) && matchesScopeFilter(item.sites, subject?.site) &&
    matchesScopeFilter(item.departments, subject?.department) && matchesScopeFilter(item.positions, subject?.position) &&
    matchesScopeFilter(item.employee_types, subject?.employment_type));
  // The employee's AND/OR setting picks the flow whose steps use that mode; mixed flows suit everyone.
  return scoped.find(item => !employeeCondition ||
    [null, employeeCondition].includes(flowConditionFromSteps(item.flow.steps))) ?? scoped[0];
}

/** AND or OR when every approval (non-CC) step uses that mode; null for mixed or unreadable flows. */
function flowConditionFromSteps(steps: unknown): 'AND' | 'OR' | null {
  const parsed = flowSchema.shape.steps.safeParse(steps);
  if (!parsed.success) return null;
  const modes = new Set(parsed.data.flatMap(step => step.mode === 'CC' ? [] : [step.mode]));
  return modes.size === 1 ? [...modes][0] as 'AND' | 'OR' : null;
}
