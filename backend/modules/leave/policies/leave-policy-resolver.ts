import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';
import { groupApprovalStages, selectActiveApprovalSteps, type ApprovalStageOperator } from './leave-approval-policy.js';
import { selectLeavePolicy, type LeavePolicyGroup } from './leave-policy-selection.js';
import type { ResolvedLeavePolicy } from '../services/leave-decision-transaction.js';

const stepsSchema = z.array(z.object({
  id: z.string().min(1).max(256), step: z.number().int().positive(), flowType: z.string().min(1),
  approvalCondition: z.string().optional(), conditionPrefix: z.string().optional(),
  condition: z.string().optional(), employeeId: z.uuid().optional(),
  description: z.string().trim().min(1).max(256).optional(),
}).loose()).min(1).max(100);

type PolicyStep = z.infer<typeof stepsSchema>[number];
type PolicyEmployee = {
  id: string;
  branch_id: string | null;
  department: string | null;
  reports_to: string | null;
  head_of_department_id?: string | null;
  leave_approval_condition?: string | null;
};
type ResolvedStep = ResolvedLeavePolicy['steps'][number];

const SUPERVISOR_FLOW_TYPES = new Set(['Line Supervisor', 'Supervisor', 'Manager']);

function applyEmployeeApprovalCondition(steps: PolicyStep[], employee: PolicyEmployee): PolicyStep[] {
  if (employee.leave_approval_condition?.trim().toUpperCase() !== 'AND') return steps;
  const hasSupervisor = steps.some((step) => SUPERVISOR_FLOW_TYPES.has(step.flowType));
  const hasHod = steps.some((step) => step.flowType === 'Head of Department');
  if (!hasSupervisor || !hasHod) return steps;
  if (employee.reports_to && employee.head_of_department_id && employee.reports_to === employee.head_of_department_id) {
    return steps;
  }
  return steps.map((step) => {
    if (step.flowType !== 'Head of Department') return step;
    const op = step.conditionPrefix || step.approvalCondition || 'AND';
    if (op !== 'OR') return step;
    return {
      ...step,
      ...(step.conditionPrefix ? { conditionPrefix: 'AND' } : {}),
      approvalCondition: 'AND',
    };
  });
}

async function resolveRoleApprovers(tx: Prisma.TransactionClient, step: PolicyStep, employee: PolicyEmployee): Promise<string[]> {
  if (!step.description || !employee.branch_id) throw new ConflictError('Role or branch is missing for approval');
  const roles = await tx.app_roles.findMany({
    where: { name: { equals: step.description, mode: 'insensitive' }, OR: [{ branch_id: employee.branch_id }, { branch_id: null }] },
    select: { id: true }, take: 2,
  });
  if (roles.length !== 1) throw new ConflictError('Approval role cannot be resolved unambiguously');
  const assignments = await tx.user_role_assignments.findMany({
    where: { role_id: roles[0].id, deleted_at: null, user_id: { not: null } }, select: { email: true },
  });
  const emails = assignments.map((assignment) => assignment.email).filter(Boolean);
  const approvers = emails.length ? await tx.employees.findMany({
    where: { deleted_at: null, status: 'active', branch_id: employee.branch_id, id: { not: employee.id }, email: { in: emails, mode: 'insensitive' } },
    select: { id: true }, take: 101,
  }) : [];
  if (!approvers.length || approvers.length > 100) throw new ConflictError('Approval role has no eligible approvers or exceeds the limit');
  return approvers.map((approver) => approver.id);
}

async function resolveIndividualApprover(tx: Prisma.TransactionClient, step: PolicyStep, employee: PolicyEmployee): Promise<string> {
  let participant: string | null = null;
  if (step.flowType === 'Employee') participant = step.employeeId || null;
  else if (step.flowType === 'Line Supervisor' || step.flowType === 'Supervisor' || step.flowType === 'Manager') participant = employee.reports_to;
  else if (step.flowType === 'Head of Department') {
    if (!employee.department || !employee.branch_id) throw new ConflictError('Department or branch is missing for head-of-department approval');
    const departments = await tx.departments.findMany({
      where: { deleted_at: null, branch_id: employee.branch_id, name: { equals: employee.department, mode: 'insensitive' } },
      select: { head_of_department_id: true }, take: 2,
    });
    if (departments.length !== 1) throw new ConflictError('Department head cannot be resolved unambiguously');
    participant = departments[0].head_of_department_id;
  } else throw new ConflictError(`Unsupported approval step type: ${step.flowType}`);
  if (!participant || participant === employee.id) throw new ConflictError('Approval step has no valid approver');
  const approver = await tx.employees.findFirst({ where: { id: participant, deleted_at: null, status: 'active' }, select: { id: true } });
  if (!approver) throw new ConflictError('Approval step refers to an unavailable employee');
  return approver.id;
}

function toSnapshotStep(step: PolicyStep, participants: string[]): ResolvedStep {
  return {
    id: step.id,
    step: step.step,
    flowType: step.flowType,
    approvalCondition: step.approvalCondition,
    conditionPrefix: step.conditionPrefix,
    condition: step.condition,
    ...(step.employeeId ? { employeeId: step.employeeId } : {}),
    participants,
  };
}

async function tryResolveStepParticipants(tx: Prisma.TransactionClient, step: PolicyStep, employee: PolicyEmployee): Promise<string[]> {
  if (step.flowType === 'Role') return resolveRoleApprovers(tx, step, employee);
  return [await resolveIndividualApprover(tx, step, employee)];
}

async function resolveStageParticipants(
  tx: Prisma.TransactionClient,
  operator: ApprovalStageOperator,
  stageSteps: PolicyStep[],
  employee: PolicyEmployee,
): Promise<Map<string, string[]>> {
  const byStepId = new Map<string, string[]>();
  let firstConflict: ConflictError | null = null;
  let resolvedCount = 0;

  await stageSteps.reduce(
    (chain, step) => chain.then(async () => {
      try {
        const participants = await tryResolveStepParticipants(tx, step, employee);
        byStepId.set(step.id, participants);
        if (participants.length) resolvedCount += 1;
      } catch (error) {
        if (!(error instanceof ConflictError)) throw error;
        if (operator === 'AND') throw error;
        firstConflict ??= error;
        byStepId.set(step.id, []);
      }
    }),
    Promise.resolve(),
  );
  if (resolvedCount === 0) {
    throw firstConflict ?? new ConflictError('Approval step has no resolvable approver');
  }
  return byStepId;
}

export async function resolveLeavePolicy(tx: Prisma.TransactionClient, leaveId: string): Promise<ResolvedLeavePolicy> {
  const [leave, groups] = await Promise.all([
    tx.leave_requests.findFirst({
      where: { id: leaveId, deleted_at: null },
      select: {
        days: true,
        employees: { select: { id: true, deleted_at: true, branch_id: true, bu_full_name: true, site: true, department: true, position: true, employment_type: true, reports_to: true, head_of_department_id: true, leave_approval_condition: true } },
      },
    }),
    tx.$queryRaw<LeavePolicyGroup[]>`SELECT id, sort_order, business_units, sites, departments, positions, employee_types, steps FROM public.leave_approval_groups`,
  ]);
  if (!leave || leave.employees.deleted_at) throw new NotFoundError('Leave employee not found');
  const employee = leave.employees;
  const selected = selectLeavePolicy(groups, employee);
  if (selected.state === 'invalid') throw new ConflictError(selected.reason);
  const parsed = stepsSchema.safeParse(selected.group.steps);
  if (!parsed.success) throw new ConflictError('Leave approval policy contains invalid steps');

  const rawDecisionSteps = parsed.data.filter((step) => step.approvalCondition !== 'CC' && step.conditionPrefix !== 'CC');
  if (!rawDecisionSteps.length) throw new ConflictError('Leave approval policy has no decision steps');
  const decisionSteps = applyEmployeeApprovalCondition(rawDecisionSteps, employee);

  const active = selectActiveApprovalSteps(decisionSteps, leave.days);
  if (!Array.isArray(active)) throw new ConflictError(active.reason);
  const stages = groupApprovalStages(active);
  if (!Array.isArray(stages)) throw new ConflictError(stages.reason);

  const resolvedById = await stages.reduce(
    (chain, stage) => chain.then(async (acc) => {
      const stageMap = await resolveStageParticipants(tx, stage.operator, stage.steps, employee);
      for (const [id, participants] of stageMap) acc.set(id, participants);
      return acc;
    }),
    Promise.resolve(new Map<string, string[]>()),
  );
  return {
    steps: decisionSteps.map((step) => toSnapshotStep(step, resolvedById.get(step.id) ?? [])),
  };
}
