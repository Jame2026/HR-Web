import type { Request } from 'express';
import type { Prisma, employees } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { canAccessRecord, type ModuleAccess } from '../../../services/module-access-policy.js';
import { closeOpenExits, hasExitStatus } from '../../../services/employee-exit-status.js';
import { NotFoundError } from '../../../utils/http-error.js';
import { MOVEMENT_FIELDS } from '../../employee-relations/policies/movement-patch-policy.js';
import { stampAnnualLeaveConfirmation, annualLeaveConfirmationPatch } from './employee-annual-leave-confirmation.js';

const basicSelect = { id: true, first_name: true, last_name: true, display_name: true, full_name: true, email: true, phone: true, branch_id: true } as const;
const digits = (value: string) => value.replace(/\D/g, '').replace(/^855/, '').replace(/^0+/, '');

export class EmployeeMutationService {
  findTarget(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true, email: true } });
  }

  async findDuplicates(excludeId: string | null, email: string | null | undefined, phone: string | null | undefined, access: ModuleAccess) {
    const cleanEmail = email?.trim();
    const phoneDigits = phone ? digits(phone) : '';
    const [emailMatch, phoneCandidates] = await Promise.all([
      cleanEmail ? prisma.employees.findFirst({ where: { deleted_at: null, email: { equals: cleanEmail, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: basicSelect }) : null,
      phoneDigits.length >= 6 ? prisma.$queryRaw<Array<{ id: string; first_name: string; last_name: string; display_name: string | null; full_name: string | null; email: string | null; phone: string | null; branch_id: string | null }>>`
        SELECT id, first_name, last_name, display_name, full_name, email, phone, branch_id FROM public.employees
        WHERE deleted_at IS NULL AND regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') LIKE ${'%' + phoneDigits}
          AND (${excludeId}::uuid IS NULL OR id <> ${excludeId}::uuid)
        LIMIT 20` : [],
    ]);
    const phoneMatch = phoneCandidates.find((row) => row.phone && digits(row.phone) === phoneDigits) || null;
    const strip = (row: typeof emailMatch) => {
      if (!row) return null;
      if (!canAccessRecord(access, { employeeId: row.id, branchId: row.branch_id }, { allowOwn: false })) {
        return { id: '', first_name: '', last_name: '', display_name: 'Another employee', full_name: 'Another employee' };
      }
      return { id: row.id, first_name: row.first_name, last_name: row.last_name, display_name: row.display_name, full_name: row.full_name };
    };
    return { email: strip(emailMatch), phone: strip(phoneMatch) };
  }

  managerExists(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true } });
  }

  async updateEmployee(req: Request, id: string, branchId: string | null, data: Record<string, unknown>, candidateProfile?: Record<string, unknown>) {
    const row = await prisma.$transaction(async (tx) => {
      const previous = await tx.employees.findFirst({
        where: { id },
        select: { status: true, hiring_status: true, al_confirmed_at: true, start_date: true, join_date: true },
      });
      if (!previous) throw new NotFoundError('Employee not found');
      const employee = await tx.employees.update({
        where: { id },
        data: { ...data, ...annualLeaveConfirmationPatch(previous, data) },
      });
      if (typeof data.status === 'string' && hasExitStatus(previous.status) && !hasExitStatus(data.status)) await closeOpenExits(tx, employee.id);
      if (NAME_FIELDS.some((key) => key in data)) await syncRoleDisplayName(tx, employee, resolveDisplayName(employee, data));
      if (candidateProfile) await syncCandidateProfile(tx, req, employee, branchId, candidateProfile);
      await syncJoiningHistory(tx, employee, data);
      await stampAnnualLeaveConfirmation(tx, employee.id, previous, data);
      return employee;
    });
    await auditEmployeeUpdate(req, id, branchId, data);
    return row;
  }
}

const NAME_FIELDS = ['display_name', 'first_name', 'last_name', 'full_name'];

/**
 * Keeps an employee's Join record in step with corrections to their joining info.
 *
 * The Join record describes the same facts as the employee row, so while the employee has no
 * change status the two must agree. Once a change status exists the employee row belongs to
 * that record and the joining history must stay as it was.
 */
async function syncJoiningHistory(tx: Prisma.TransactionClient, employee: employees, data: Record<string, unknown>) {
  const changed = Object.keys(data).filter((key) => MOVEMENT_FIELDS.has(key));
  const dateChanged = 'join_date' in data || 'start_date' in data;
  if (!changed.length && !dateChanged) return;

  const join = await tx.employee_movements.findFirst({
    where: { employee_id: employee.id, deleted_at: null, title: { equals: 'Join', mode: 'insensitive' } },
    select: { id: true, new_values: true },
  });
  if (!join) return;
  const others = await tx.employee_movements.findMany({
    where: { employee_id: employee.id, deleted_at: null },
    select: { title: true },
  });
  const hasChangeStatus = others.some((row) => (row.title ?? '').trim().toLowerCase() !== 'join');
  if (hasChangeStatus) return;

  const snapshot: Record<string, unknown> = { ...((join.new_values ?? {}) as Record<string, unknown>) };
  for (const key of changed) {
    const value = (employee as Record<string, unknown>)[key];
    if (value instanceof Date) snapshot[key] = value.toISOString().slice(0, 10);
    else if (value === null || value === undefined) delete snapshot[key];
    else snapshot[key] = value;
  }
  // The joining date lives in the Join record's snapshot and as its effective date.
  const joinDate = employee.join_date ? new Date(employee.join_date).toISOString().slice(0, 10) : null;
  if (joinDate) snapshot.join_date = joinDate;
  await tx.employee_movements.update({ where: { id: join.id }, data: {
    new_values: snapshot as Prisma.InputJsonObject,
    ...(joinDate ? { effective_date: new Date(`${joinDate}T00:00:00Z`) } : {}),
    updated_at: new Date(),
  } });
}

type PersonNames = Pick<employees, 'display_name' | 'full_name' | 'first_name' | 'last_name'>;

function resolveDisplayName(employee: PersonNames, data: Record<string, unknown>) {
  const firstLast = `${employee.first_name || ''} ${employee.last_name || ''}`.trim();
  if ('display_name' in data) return employee.display_name || employee.full_name || firstLast;
  if ('full_name' in data) return employee.full_name || employee.display_name || firstLast;
  return `${employee.last_name || ''} ${employee.first_name || ''}`.trim() || employee.display_name || employee.full_name || '';
}

function phoneLoginEmails(phone: string | null) {
  const raw = (phone || '').replace(/\D/g, '');
  if (!raw) return [];
  let national = raw;
  if (raw.startsWith('855') && raw.length >= 11) national = `0${raw.slice(3)}`;
  else if (!raw.startsWith('0')) national = `0${raw}`;
  return [...new Set([`${national}@phone.hrmsystem.local`, `${raw}@phone.hrmsystem.local`])];
}

async function syncRoleDisplayName(tx: Prisma.TransactionClient, employee: Pick<employees, 'id' | 'email' | 'phone'>, displayName: string) {
  const phoneEmails = phoneLoginEmails(employee.phone);
  await tx.user_role_assignments.updateMany({
    where: { deleted_at: null, OR: [
      { user_id: employee.id },
      ...(employee.email ? [{ email: { equals: employee.email, mode: 'insensitive' as const } }] : []),
      ...phoneEmails.map((email) => ({ email: { equals: email, mode: 'insensitive' as const } })),
    ] },
    data: { display_name: displayName },
  });
}

async function syncCandidateProfile(tx: Prisma.TransactionClient, req: Request, employee: Pick<employees, 'candidate_id' | 'candidate_code'>, branchId: string | null, candidateProfile: Record<string, unknown>) {
  const select = { id: true, job_postings: { select: { branch_id: true } } } as const;
  let candidate;
  if (employee.candidate_id) {
    candidate = await tx.candidates.findFirst({ where: { id: employee.candidate_id, deleted_at: null }, select });
  } else if (employee.candidate_code) {
    candidate = await tx.candidates.findFirst({ where: { candidate_code: employee.candidate_code, deleted_at: null }, select });
  }
  if (!candidate) throw new NotFoundError('Linked candidate profile not found');
  const updated = await tx.candidates.updateMany({ where: { id: candidate.id, deleted_at: null }, data: candidateProfile as any });
  if (updated.count !== 1) throw new NotFoundError('Linked candidate profile not found');
  await tx.audit_logs.create({ data: {
    module: 'employees', action: 'updated', entity_type: 'candidate', entity_id: candidate.id,
    branch_id: candidate.job_postings?.branch_id ?? branchId,
    actor_name: req.user?.email || req.user?.id || 'Unknown', actor_role: req.user?.role || 'Staff',
    description: 'Updated linked candidate professional profile',
  } });
}

async function auditEmployeeUpdate(req: Request, id: string, branchId: string | null, data: Record<string, unknown>) {
  try {
    const actor = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
    const keys = Object.keys(data);
    await prisma.audit_logs.create({ data: {
      module: 'employees', action: 'updated', entity_type: 'employee', entity_id: id, branch_id: branchId,
      description: `Updated employee fields: ${keys.slice(0, 20).join(', ')}${keys.length > 20 ? ', …' : ''}`,
      actor_name: actor?.display_name || actor?.full_name || `${actor?.first_name || ''} ${actor?.last_name || ''}`.trim() || req.user?.email || 'Unknown',
      actor_role: req.user?.role || 'Staff',
    } });
  } catch { /* Audit failure must not fail the employee update. */ }
}

export const employeeMutationService = new EmployeeMutationService();
