import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { ConflictError } from '../../../utils/http-error.js';
import { approvalModuleStorageLock } from './approval-module-settings.js';
import type { FlowInput, StepUpdate } from '../validators/approval-flow.validator.js';

export function runWithModuleLocks<T>(codes: string[], action: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock_shared(hashtextextended(${approvalModuleStorageLock}, 0))`;
    for (const code of [...codes].sort()) {
      const lockKey = 'approval_flow_module:' + code;
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    }
    return action(tx);
  });
}

export async function searchEmployees(search: string) {
  const employees = await prisma.employees.findMany({
    where: { deleted_at: null, status: 'active', ...(search ? { OR: [
      { display_name: { contains: search, mode: 'insensitive' } }, { first_name: { contains: search, mode: 'insensitive' } },
      { last_name: { contains: search, mode: 'insensitive' } }, { employee_code: { contains: search, mode: 'insensitive' } },
      ...(z.uuid().safeParse(search).success ? [{ id: search }] : []),
    ] } : {}) },
    select: { id: true, first_name: true, last_name: true, display_name: true, employee_code: true },
    take: 50, orderBy: [{ first_name: 'asc' }, { id: 'asc' }],
  });
  return employees.map(employee => ({
    id: employee.id, name: employee.display_name || [employee.last_name, employee.first_name].filter(Boolean).join(' '), code: employee.employee_code,
  }));
}

export function createFlow(input: FlowInput, createdBy: string) {
  return prisma.approval_flows.create({ data: { ...input, created_by: createdBy } });
}

export function updateFlow(id: string, input: FlowInput) {
  return prisma.approval_flows.update({ where: { id }, data: input });
}

export async function updateSteps(id: string, { steps, expectedSteps }: StepUpdate) {
  const saved = await prisma.approval_flows.updateMany({
    where: { id, steps: { equals: expectedSteps } },
    data: { steps },
  });
  if (!saved.count) throw new ConflictError('The approval steps changed. Refresh and try again.');
  return { count: saved.count };
}

export async function deleteFlow(id: string) {
  try {
    return await prisma.approval_flows.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new ConflictError('This flow is assigned or has approval history. Deactivate it to preserve that history.');
    }
    throw error;
  }
}

export function deleteAssignment(id: string) {
  return prisma.approval_flow_assignments.delete({ where: { id } });
}
