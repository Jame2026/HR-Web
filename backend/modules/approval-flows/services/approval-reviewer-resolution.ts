import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import {
  resolveEmployeeIdByName, resolveReviewerAccounts, reviewerSubjectSelect, buildRoleMembersWhere,
  type ReviewerPerson, type ReviewerSubject,
} from '../repositories/approval-account-lookup.js';
import type { FlowStage } from '../policies/approval-policy.js';
import type { Tx } from '../types/approval-flow.types.js';

function reviewerTypeLabel(type: FlowStage['reviewers'][number]['type']) {
  if (type === 'supervisor') return 'Line Supervisor';
  if (type === 'department_head') return 'Head of Department';
  if (type === 'role') return 'Role';
  return 'Specific Employee';
}

export async function resolveReviewerRuleEmployeeId(
  tx: Tx, rule: FlowStage['reviewers'][number], subject: ReviewerSubject | null,
): Promise<string | null> {
  if (rule.type === 'employee') return rule.target;
  if (rule.type === 'supervisor') {
    return subject?.reports_to || await resolveEmployeeIdByName(tx, subject?.line_manager);
  }
  if (rule.type === 'department_head') {
    return subject?.head_of_department_id || await resolveEmployeeIdByName(tx, subject?.head_of_department);
  }
  return null;
}

export type StepReviewerRule = {
  stageNumber: number;
  rule: FlowStage['reviewers'][number];
  subject: ReviewerSubject | null;
  branchId: string | null;
  creator: string | null;
  isCc: boolean;
};
export type StepReviewers = { people: (ReviewerPerson & { position?: string | null })[]; excludedSelfOrCreator: boolean; unassigned?: string };

const noReviewers: StepReviewers = { people: [], excludedSelfOrCreator: false };

export async function resolveStepReviewers(tx: Tx, input: StepReviewerRule): Promise<StepReviewers> {
  const { stageNumber, rule, subject, branchId, isCc } = input;
  const label = `Step ${stageNumber} (${reviewerTypeLabel(rule.type)})`;
  const skipCcOrFail = (problem: string) => {
    if (isCc) return noReviewers;
    throw new ConflictError(`${label}: ${problem}`);
  };

  let where: Prisma.employeesWhereInput;
  if (rule.type === 'role') {
    const role = await tx.app_roles.findFirst({
      where: { id: BigInt(rule.target), OR: [{ branch_id: branchId }, { branch_id: null }] }, select: { id: true, branch_id: true },
    });
    if (!role) return skipCcOrFail('role is unavailable for this branch');
    const assigned = await tx.user_role_assignments.findMany({
      where: { role_id: role.id, deleted_at: null },
      select: { email: true, user_id: true },
    });
    if (!assigned.length) return skipCcOrFail('no users are assigned to this role');
    where = await buildRoleMembersWhere(tx, role, assigned);
  } else {
    const employeeId = await resolveReviewerRuleEmployeeId(tx, rule, subject);
    if (!employeeId) {
      if (isCc) return noReviewers;
      if (rule.type !== 'employee') return { ...noReviewers, unassigned: reviewerTypeLabel(rule.type) };
      return skipCcOrFail('no reviewer employee is selected');
    }
    where = { id: employeeId };
  }

  const employees = await tx.employees.findMany({
    where: { deleted_at: null, status: 'active', ...where }, select: reviewerSubjectSelect, take: 101,
  });
  if (employees.length > 100) return skipCcOrFail('too many reviewers (maximum 100)');
  if (!employees.length) {
    return skipCcOrFail(rule.type === 'role'
      ? 'no active employee profile matches the users in this role'
      : 'assigned reviewer is inactive or missing');
  }
  const withAccounts = (await resolveReviewerAccounts(tx, employees)).filter(person => person.userIds.length > 0);
  if (!withAccounts.length) return skipCcOrFail('reviewer has no active user account');

  return eligibleReviewers(input, withAccounts, new Map(employees.map(employee => [employee.id, employee.position])));
}

function eligibleReviewers(input: StepReviewerRule, withAccounts: ReviewerPerson[], positions: Map<string, string | null>): StepReviewers {
  const { isCc, subject, creator } = input;
  const people = withAccounts.flatMap(person => {
    if (!isCc && person.employeeId === subject?.id) return [];
    const ids = isCc ? person.userIds : person.userIds.filter(id => id !== creator);
    return ids.length ? [{ ...person, userIds: ids, position: positions.get(person.employeeId) }] : [];
  });
  return { people, excludedSelfOrCreator: !isCc && people.length === 0 };
}
