import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';

const CHANGE_STATUS_KEY = 'movement_change_status_types';

export type ComplaintActor = { name: string; role: string };
type ComplaintRow = Awaited<ReturnType<typeof prisma.complaints_suggestions.findUniqueOrThrow>>;

function complaintAuditData(actor: ComplaintActor, action: string, row: ComplaintRow, snapshot?: Record<string, unknown>): Prisma.audit_logsUncheckedCreateInput {
  return {
    module: 'employees', action, entity_type: 'complaints_suggestions', entity_id: row.id, branch_id: row.branch_id,
    actor_name: actor.name, actor_role: actor.role,
    description: `${action[0].toUpperCase()}${action.slice(1)} ${row.type || 'entry'}`,
    metadata: (snapshot ?? {}) as Prisma.InputJsonValue,
  };
}

export class EmployeeRelationsService {
  async getMovementChangeStatusTypes() {
    return (await prisma.system_settings.findUnique({ where: { key: CHANGE_STATUS_KEY }, select: { value: true } }))?.value ?? null;
  }
  async saveMovementChangeStatusTypes(value: string, actorName: string, actorRole: string) {
    await prisma.$transaction([
      prisma.system_settings.upsert({ where: { key: CHANGE_STATUS_KEY }, create: { key: CHANGE_STATUS_KEY, value, type: 'json' }, update: { value, type: 'json', updated_at: new Date() } }),
      prisma.audit_logs.create({ data: { module: 'employees', action: 'updated', entity_type: 'system_setting', entity_id: randomUUID(), actor_name: actorName, actor_role: actorRole, description: 'Updated movement change status types', metadata: { setting_key: CHANGE_STATUS_KEY } } }),
    ]);
  }
  listLegacyMovements(branchId: string | null, global: boolean) {
    return prisma.audit_logs.findMany({ where: { module: 'employees', entity_type: 'movement', ...(global || !branchId ? {} : { branch_id: branchId }) }, orderBy: { created_at: 'desc' }, take: 2000 });
  }
  listComplaints(scope: Record<string, unknown>) {
    return prisma.complaints_suggestions.findMany({ where: scope as never, orderBy: [{ entry_date: 'desc' }, { created_at: 'desc' }], take: 2000, include: { employees: true, branches: { select: { id: true, name: true } } } });
  }
  complaintEmployee(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true } });
  }
  createComplaint(data: Record<string, unknown>, actor: ComplaintActor) {
    return prisma.$transaction(async (tx) => {
      const row = await tx.complaints_suggestions.create({ data: data as never });
      await tx.audit_logs.create({ data: complaintAuditData(actor, 'created', row) });
      return row;
    });
  }
  async getComplaint(id: string) {
    const row = await prisma.complaints_suggestions.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Entry not found');
    return row;
  }
  updateComplaint(id: string, data: Record<string, unknown>, actor: ComplaintActor) {
    return prisma.$transaction(async (tx) => {
      const row = await tx.complaints_suggestions.update({ where: { id }, data: { ...data, updated_at: new Date() } as never });
      await tx.audit_logs.create({ data: complaintAuditData(actor, 'updated', row, { fields: Object.keys(data) }) });
      return row;
    });
  }
  deleteComplaint(id: string, actor: ComplaintActor, snapshot: Record<string, unknown>) {
    return prisma.$transaction(async (tx) => {
      const row = await tx.complaints_suggestions.delete({ where: { id } });
      await tx.audit_logs.create({ data: complaintAuditData(actor, 'deleted', row, { deleted_entry: snapshot }) });
      return row;
    });
  }
}
export const employeeRelationsService = new EmployeeRelationsService();
