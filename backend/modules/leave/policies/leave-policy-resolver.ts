import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';
import { selectLeavePolicy, type LeavePolicyGroup } from './leave-policy-selection.js';
import type { ResolvedLeavePolicy } from '../services/leave-decision-transaction.js';

const stepsSchema = z.array(z.object({
  id: z.string().min(1).max(256), step: z.number().int().positive(), flowType: z.string().min(1),
  approvalCondition: z.string().optional(), conditionPrefix: z.string().optional(),
  condition: z.string().optional(), employeeId: z.string().uuid().optional(),
  description: z.string().trim().min(1).max(256).optional(),
}).passthrough()).min(1).max(100);

type PolicyStep = z.infer<typeof stepsSchema>[number];
type PolicyEmployee = { id: string; branch_id: string | null; department: string | null; reports_to: string | null };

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

/** Resolve identities from the database; caller must run inside the decision transaction. */
export async function resolveLeavePolicy(tx: Prisma.TransactionClient, leaveId: string): Promise<ResolvedLeavePolicy> {
  const leave = await tx.leave_requests.findFirst({
    where: { id: leaveId, deleted_at: null },
    select: { employees: { select: { id: true, deleted_at: true, branch_id: true, bu_full_name: true, site: true, department: true, position: true, employment_type: true, reports_to: true } } },
  });
  if (!leave || leave.employees.deleted_at) throw new NotFoundError('Leave employee not found');
  const employee = leave.employees;
  const groups = await tx.$queryRaw<LeavePolicyGroup[]>`SELECT id, sort_order, business_units, sites, departments, positions, employee_types, steps FROM public.leave_approval_groups`;
  const selected = selectLeavePolicy(groups, employee);
  if (selected.state === 'invalid') throw new ConflictError(selected.reason);
  const parsed = stepsSchema.safeParse(selected.group.steps);
  if (!parsed.success) throw new ConflictError('Leave approval policy contains invalid steps');
  const steps: ResolvedLeavePolicy['steps'] = [];
  for (const step of parsed.data) {
    // CC entries do not authorize decisions and are handled by notifications.
    if (step.approvalCondition === 'CC' || step.conditionPrefix === 'CC') continue;
    if (step.flowType === 'Role') {
      const participants = await resolveRoleApprovers(tx, step, employee);
      steps.push({ id: step.id, step: step.step, flowType: step.flowType, approvalCondition: step.approvalCondition,
        conditionPrefix: step.conditionPrefix, condition: step.condition, participants });
      continue;
    }
    const participant = await resolveIndividualApprover(tx, step, employee);
    steps.push({ id: step.id, step: step.step, flowType: step.flowType, approvalCondition: step.approvalCondition,
      conditionPrefix: step.conditionPrefix, condition: step.condition, employeeId: step.employeeId, participants: [participant] });
  }
  if (!steps.length) throw new ConflictError('Leave approval policy has no decision steps');
  return { steps };
}
