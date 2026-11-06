import { randomUUID } from 'node:crypto';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';

const CHANGE_STATUS_KEY = 'movement_change_status_types';

export class EmployeeRelationsService {
  async taskStatsContext(employeeId: string, userId: string, email?: string) {
    const [employee, assignment] = await Promise.all([
      prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true } }),
      prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] }, select: { app_roles: { select: { task_view_all_employees: true, task_view_own_branch: true } } }, orderBy: { updated_at: 'desc' } }),
    ]);
    if (!employee) throw new NotFoundError('Employee not found');
    const tasks = await prisma.tasks.findMany({ where: { assigned_to: employeeId, deleted_at: null }, select: { status: true, due_date: true } });
    return { employee, role: assignment?.app_roles, tasks };
  }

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
  createComplaint(data: Record<string, unknown>) {
    return prisma.complaints_suggestions.create({ data: data as never });
  }
  async getComplaint(id: string) {
    const row = await prisma.complaints_suggestions.findUnique({ where: { id } });
    if (!row) throw new NotFoundError('Entry not found');
    return row;
  }
  updateComplaint(id: string, data: Record<string, unknown>) {
    return prisma.complaints_suggestions.update({ where: { id }, data: { ...data, updated_at: new Date() } as never });
  }
  deleteComplaint(id: string) { return prisma.complaints_suggestions.delete({ where: { id } }); }
}
export const employeeRelationsService = new EmployeeRelationsService();
