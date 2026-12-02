import { prisma } from '../../../config/database.js';
import { ConflictError, NotFoundError } from '../../../utils/http-error.js';

export class EmployeeBulkDeleteService {
  async findTargets(ids: string[]) {
    const rows = await prisma.employees.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: { id: true, branch_id: true, email: true },
    });
    if (rows.length !== ids.length) throw new NotFoundError('One or more selected employees were not found');
    return rows;
  }

  async delete(ids: string[], deletedBy: string, actorRole: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.employees.findMany({
        where: { id: { in: ids }, deleted_at: null },
        select: { id: true, branch_id: true, email: true },
      });
      if (rows.length !== ids.length) throw new ConflictError('One or more employees changed; refresh and try again');

      const now = new Date();
      const updated = await tx.employees.updateMany({
        where: { id: { in: ids }, deleted_at: null },
        data: { deleted_at: now, deleted_by: deletedBy },
      });
      if (updated.count !== ids.length) throw new ConflictError('Employees changed during deletion; refresh and try again');

      // A deleted employee's Change Status history (including the Join record) goes with them, so no
      // movement stays attached to an employee that no longer exists. Soft delete keeps the audit trail.
      await tx.employee_movements.updateMany({
        where: { employee_id: { in: ids }, deleted_at: null },
        data: { deleted_at: now },
      });

      const emails = [...new Set(rows.map((row) => row.email?.trim().toLowerCase()).filter((email): email is string => Boolean(email)))];
      if (emails.length) {
        await tx.user_role_assignments.updateMany({
          where: { deleted_at: null, email: { in: emails } },
          data: { deleted_at: now, deleted_by: deletedBy, role_id: null, updated_at: now },
        });
      }

      await tx.audit_logs.createMany({
        data: rows.map((row) => ({
          module: 'employees',
          action: 'deleted',
          entity_type: 'employee',
          entity_id: row.id,
          branch_id: row.branch_id,
          actor_name: deletedBy,
          actor_role: actorRole,
          description: 'Bulk deleted employee',
        })),
      });
      return { count: updated.count };
    });
  }
}

export const employeeBulkDeleteService = new EmployeeBulkDeleteService();
