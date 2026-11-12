import { prisma } from '../../../config/database.js';
import { isGlobalAdmin, type GrantRole } from '../policies/role-grant-policy.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';

export class AdminRolesService {
  async callerRole(userId: string, email: string | undefined, fallbackRole: string | undefined): Promise<GrantRole | null> {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] },
      include: { app_roles: true }, orderBy: { updated_at: 'desc' },
    });
    if (assignment?.app_roles) return assignment.app_roles as unknown as GrantRole;
    if (fallbackRole && /super\s*admin|admin/i.test(fallbackRole)) return { name: fallbackRole, is_admin: true, branch_id: null, allowed_modules: ['*'] };
    return null;
  }

  listRoles() { return prisma.app_roles.findMany({ orderBy: { id: 'asc' } }); }
  createRole(data: Record<string, unknown>) { return prisma.app_roles.create({ data: data as never }); }
  async updateRole(id: number, data: Record<string, unknown>) {
    if (!await prisma.app_roles.findUnique({ where: { id }, select: { id: true } })) throw new NotFoundError('Role not found');
    return prisma.app_roles.update({ where: { id }, data: { ...data, updated_at: new Date() } as never });
  }
  async deleteRole(id: number) {
    const inUse = await prisma.user_role_assignments.count({ where: { role_id: id, deleted_at: null } });
    if (inUse) throw new ValidationError(`Role is assigned to ${inUse} user(s); reassign them first`);
    await prisma.app_roles.delete({ where: { id } });
  }

  async listAssignments(role: GrantRole) {
    const global = isGlobalAdmin(role);
    const branchEmails = global ? [] : (await prisma.employees.findMany({ where: { branch_id: role.branch_id, deleted_at: null, email: { not: null } }, select: { email: true } })).map((employee) => employee.email!);
    return prisma.user_role_assignments.findMany({
      where: global ? {} : { OR: [{ app_roles: { branch_id: role.branch_id } }, { email: { in: branchEmails, mode: 'insensitive' } }] },
      include: { app_roles: { select: { id: true, name: true, color: true, is_admin: true, branch_id: true, work_location_id: true } } },
      orderBy: { created_at: 'desc' }, take: 5000,
    });
  }

  listPasswordResetRequests() {
    return prisma.password_reset_requests.findMany({ where: { deleted_at: null }, orderBy: { requested_at: 'desc' }, take: 50,
      select: { id: true, email: true, status: true, requested_at: true, acted_at: true } });
  }

  async deletePasswordResetRequest(id: string, deletedBy: string | null) {
    const result = await prisma.password_reset_requests.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: deletedBy } });
    if (!result.count) throw new NotFoundError('Request not found');
  }
}

export const adminRolesService = new AdminRolesService();
