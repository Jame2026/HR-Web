import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { evaluateApprovalStages, selectActiveApprovalSteps } from '../../leave/policies/leave-approval-policy.js';
import { ConflictError } from '../../../utils/http-error.js';

export const timeRequestStepsSchema = z.array(z.object({
  id: z.string().min(1).max(256),
  step: z.number().int().positive(),
  employeeId: z.uuid().optional(),
  flowType: z.enum(['Line Supervisor', 'Head of Department', 'HR Division and Department', 'Employee', 'Role']),
  flowTitle: z.string().trim().min(1).max(256),
  description: z.string().trim().min(1).max(256),
  approvalCondition: z.enum(['AND', 'OR', 'CC']).optional(),
  conditionPrefix: z.enum(['', 'AND', 'OR', 'CC']).optional(),
  condition: z.string().regex(/^>=\s*\d+(?:\.\d+)?$/),
  expiredHours: z.union([z.string().max(20), z.number().nonnegative()]).optional(),
  displayInPrint: z.boolean(),
  avatarUrl: z.string().nullable().optional(),
  position: z.string().nullable().optional(),
}).strip()).min(1).max(100);

type FlowStep = z.infer<typeof timeRequestStepsSchema>[number];
type PolicyEmployee = { id: string; branch_id: string | null; department: string | null; reports_to: string | null; head_of_department_id?: string | null };

async function resolveRoleApprovers(tx: Prisma.TransactionClient, step: FlowStep, employee: PolicyEmployee): Promise<string[]> {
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

async function resolveIndividualApprover(tx: Prisma.TransactionClient, step: FlowStep, employee: PolicyEmployee): Promise<string> {
  let participant: string | null = null;
  if (step.flowType === 'Employee') participant = step.employeeId || null;
  else if (step.flowType === 'Line Supervisor') participant = employee.reports_to;
  else if (step.flowType === 'Head of Department') {
    if (employee.head_of_department_id) {
      participant = employee.head_of_department_id;
    } else {
      if (!employee.department || !employee.branch_id) throw new ConflictError('Department or branch is missing for head-of-department approval');
      const departments = await tx.departments.findMany({
        where: { deleted_at: null, branch_id: employee.branch_id, name: { equals: employee.department, mode: 'insensitive' } },
        select: { head_of_department_id: true }, take: 2,
      });
      if (departments.length !== 1) throw new ConflictError('Department head cannot be resolved unambiguously');
      participant = departments[0].head_of_department_id;
    }
  } else throw new ConflictError(`Unsupported approval step type: ${step.flowType}`);
  if (!participant || participant === employee.id) throw new ConflictError('Approval step has no valid approver');
  const approver = await tx.employees.findFirst({ where: { id: participant, deleted_at: null, status: 'active' }, select: { id: true } });
  if (!approver) throw new ConflictError('Approval step refers to an unavailable employee');
  return approver.id;
}

async function resolveApprovalParticipants(tx: Prisma.TransactionClient, step: FlowStep, employee: PolicyEmployee): Promise<string[]> {
  return step.flowType === 'Role'
    ? resolveRoleApprovers(tx, step, employee)
    : [await resolveIndividualApprover(tx, step, employee)];
}


type Workflow = {
  steps: (FlowStep & { participants: string[] })[];
  decisions: { stepId: string; employeeId: string }[];
  ccEmployeeIds: string[];
};

export function evaluateTimeRequestWorkflow(workflow: Workflow, employeeId = '') {
  return evaluateApprovalStages(workflow.steps, workflow.decisions, employeeId,
    step => workflow.steps.find(candidate => candidate.id === step.id)?.participants ?? null, 1);
}

export function getTimeRequestWorkflow(value: Prisma.JsonValue | undefined): Workflow | null {
  // These snapshots are written solely by the server after resolving a validated flow.
  return value == null ? null : value as unknown as Workflow;
}

export function legacyTimeRequestSteps(mode: string): FlowStep[] {
  return (mode === 'supervisor' ? ['Line Supervisor'] as const : ['Line Supervisor', 'Head of Department'] as const)
    .map((flowType, index) => ({
      id: `legacy-${index}`, flowTitle: 'Approved by', flowType, description: flowType,
      approvalCondition: mode === 'or' ? 'OR' : 'AND', step: 1, condition: '>=0', displayInPrint: true,
    }));
}

export function validateTimeRequestSteps(steps: FlowStep[]) {
  if (steps.some(step => step.flowType === 'Employee' && !step.employeeId)
    || steps.some(step => step.flowType === 'HR Division and Department' && step.approvalCondition !== 'CC')) {
    throw new ConflictError('Select an employee for Employee steps and use CC for HR Division and Department');
  }
  // Every Time Request covers one attendance date, including requests submitted in a batch.
  const result = evaluateApprovalStages(steps, [], '', () => ['validation'], 1);
  if (result.state === 'invalid') throw new ConflictError(result.reason);
}

export async function resolveTimeRequestWorkflow(
  tx: Prisma.TransactionClient,
  value: Prisma.JsonValue,
  employee: Parameters<typeof resolveApprovalParticipants>[2],
): Promise<Workflow> {
  const steps = timeRequestStepsSchema.parse(value);
  const active = selectActiveApprovalSteps(steps, 1);
  if (!Array.isArray(active)) throw new ConflictError(active.reason);
  const ccSteps = steps.filter(step => (step.approvalCondition === 'CC' || step.conditionPrefix === 'CC')
    && step.flowType !== 'HR Division and Department' && Number(step.condition.slice(2)) <= 1);
  const [resolvedSteps, ccEmployeeIds] = await Promise.all([
    Promise.all(active.map(async step => ({ ...step, participants: await resolveApprovalParticipants(tx, step, employee) }))),
    Promise.all(ccSteps.map(step => resolveApprovalParticipants(tx, step, employee))),
  ]);
  const workflow: Workflow = {
    steps: resolvedSteps.sort((a, b) => a.step - b.step),
    decisions: [],
    ccEmployeeIds: [...new Set(ccEmployeeIds.flat())],
  };
  const result = evaluateTimeRequestWorkflow(workflow);
  if (result.state === 'invalid') throw new ConflictError(result.reason);
  return workflow;
}
