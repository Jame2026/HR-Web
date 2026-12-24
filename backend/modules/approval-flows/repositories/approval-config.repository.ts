import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { ConflictError } from '../../../utils/http-error.js';
import { approvalModuleStorageLock } from './approval-module-settings.js';
import type { FlowInput, StepUpdate } from '../validators/approval-flow.validator.js';

export type ApprovalConfigAuditAction = 'created' | 'updated' | 'deleted';

export async function recordConfigAudit(
  tx: Prisma.TransactionClient,
  actorId: string,
  action: ApprovalConfigAuditAction,
  entityType: string,
  entityId: string | null,
  description: string,
  metadata: Record<string, unknown>,
) {
  await tx.audit_logs.create({
    data: {
      module: 'settings',
      action,
      entity_type: entityType,
      entity_id: entityId,
      description,
      metadata: { actorId, ...metadata } as Prisma.InputJsonValue,
    },
  });
}

export function runWithModuleLocks<T>(codes: string[], action: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock_shared(hashtextextended(${approvalModuleStorageLock}, 0))`;
    const sortedCodes = [...new Set(codes)].sort((a, b) => a.localeCompare(b));
    await sortedCodes.reduce<Promise<unknown>>(
      (chain, code) => chain.then(() => {
        const lockKey = 'approval_flow_module:' + code;
        return tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
      }),
      Promise.resolve(),
    );
    return action(tx);
  }, { maxWait: 2000, timeout: 5000 });
}

export async function searchEmployees(search: string) {
  const employees = await prisma.employees.findMany({
    where: { deleted_at: null, status: 'active', ...(search ? { OR: [
      { display_name: { contains: search, mode: 'insensitive' } }, { first_name: { contains: search, mode: 'insensitive' } },
      { last_name: { contains: search, mode: 'insensitive' } }, { employee_code: { contains: search, mode: 'insensitive' } },
      ...(z.uuid().safeParse(search).success ? [{ id: search }] : []),
    ] } : {}) },
    select: {
      id: true, first_name: true, last_name: true, display_name: true, employee_code: true,
      avatar_url: true, position: true, role: true, department: true, employee_level: true,
    },
    take: 50, orderBy: [{ first_name: 'asc' }, { id: 'asc' }],
  });
  return employees.map(employee => ({
    id: employee.id, name: employee.display_name || [employee.last_name, employee.first_name].filter(Boolean).join(' '), code: employee.employee_code,
    avatarUrl: employee.avatar_url, position: employee.position, role: employee.role,
    department: employee.department, employeeLevel: employee.employee_level,
  }));
}

export function createFlow(input: FlowInput, createdBy: string) {
  return prisma.$transaction(async tx => {
    const flow = await tx.approval_flows.create({ data: { ...input, created_by: createdBy } });
    await recordConfigAudit(tx, createdBy, 'created', 'approval_flow', flow.id, 'Approval flow created', {
      name: flow.name, is_active: flow.is_active,
    });
    return flow;
  }, { maxWait: 2000, timeout: 5000 });
}

export function updateFlow(id: string, input: FlowInput, actorId: string) {
  return prisma.$transaction(async tx => {
    const flow = await tx.approval_flows.update({ where: { id }, data: input });
    await recordConfigAudit(tx, actorId, 'updated', 'approval_flow', flow.id, 'Approval flow updated', {
      name: flow.name, is_active: flow.is_active,
    });
    return flow;
  }, { maxWait: 2000, timeout: 5000 });
}

export async function updateSteps(id: string, { steps, expectedSteps }: StepUpdate, actorId: string) {
  return prisma.$transaction(async tx => {
    const saved = await tx.approval_flows.updateMany({
      where: { id, steps: { equals: expectedSteps } },
      data: { steps },
    });
    if (!saved.count) throw new ConflictError('The approval steps changed. Refresh and try again.');
    await recordConfigAudit(tx, actorId, 'updated', 'approval_flow_steps', id, 'Approval flow steps updated', {
      stepCount: steps.length,
    });
    return { count: saved.count };
  }, { maxWait: 2000, timeout: 5000 });
}

export async function deleteFlow(id: string, actorId: string) {
  try {
    return await prisma.$transaction(async tx => {
      const flow = await tx.approval_flows.delete({ where: { id } });
      await recordConfigAudit(tx, actorId, 'deleted', 'approval_flow', flow.id, 'Approval flow deleted', {
        name: flow.name,
      });
      return flow;
    }, { maxWait: 2000, timeout: 5000 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new ConflictError('This flow is assigned or has approval history. Deactivate it to preserve that history.');
    }
    throw error;
  }
}

export function deleteAssignment(id: string, actorId: string) {
  return prisma.$transaction(async tx => {
    const assignment = await tx.approval_flow_assignments.delete({ where: { id } });
    await recordConfigAudit(tx, actorId, 'deleted', 'approval_flow_assignment', assignment.id, 'Approval flow assignment deleted', {
      module: assignment.module, flow_id: assignment.flow_id, priority: assignment.priority,
    });
    return assignment;
  }, { maxWait: 2000, timeout: 5000 });
}
