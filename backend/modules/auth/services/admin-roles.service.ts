import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { isGlobalAdmin, type GrantRole } from '../policies/role-grant-policy.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

/** One stored (role, permission) pair from public.role_permissions. */
interface RolePermissionRow {
  role_id: bigint | number;
  permission: string;
}

/** The saved state a permission write returns to the caller. */
export interface SavedRolePermissions {
  allowed_modules: string[];
  permissions: string[];
}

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

  /**
   * Every role plus its permission rows.
   *
   * `permissions` is the granular list the matrix edits; `allowed_modules` stays
   * the derived module list every other resolver reads. A role that has no rows
   * yet (table not migrated, or written by an older code path) falls back to its
   * allowed_modules so no access is invented or lost.
   */
  async listRoles() {
    const roles = await prisma.app_roles.findMany({ orderBy: { id: 'asc' } });
    let rows: RolePermissionRow[] = [];
    try {
      rows = await prisma.$queryRaw<RolePermissionRow[]>`
        SELECT role_id, permission FROM public.role_permissions
      `;
    } catch (error) {
      // 42P01 = table does not exist yet (migration not applied).
      if ((error as { meta?: { code?: string } })?.meta?.code !== '42P01') throw error;
    }

    const byRole = new Map<number, string[]>();
    for (const row of rows) {
      const roleId = Number(row.role_id);
      const list = byRole.get(roleId);
      if (list) list.push(row.permission);
      else byRole.set(roleId, [row.permission]);
    }

    return roles.map((role) => ({
      ...role,
      permissions: (byRole.get(Number(role.id)) ?? role.allowed_modules ?? []).slice().sort(),
    }));
  }

  /**
   * Applies a grant/revoke diff for one role through update_role_permissions(),
   * which deletes the revokes, inserts the grants and recomputes
   * allowed_modules in a single transaction.
   */
  async updatePermissions(
    id: number,
    grants: string[],
    revokes: string[],
    actor: { userId?: string | null; email?: string | null },
  ): Promise<SavedRolePermissions> {
    try {
      const rows = await prisma.$queryRaw<SavedRolePermissions[]>`
        SELECT allowed_modules, permissions
        FROM public.update_role_permissions(
          ${BigInt(id)},
          ${JSON.stringify(grants ?? [])}::jsonb,
          ${JSON.stringify(revokes ?? [])}::jsonb,
          ${actor.userId ?? null},
          ${actor.email ?? null}
        )
      `;
      const saved = rows[0];
      if (!saved) throw new ValidationError('The permission change was not saved');
      return {
        allowed_modules: saved.allowed_modules ?? [],
        permissions: saved.permissions ?? [],
      };
    } catch (error) {
      throw mapPermissionWriteError(error);
    }
  }

  /**
   * Keeps role_permissions aligned when a role is created or edited through the
   * role form, which still speaks the module-level allowed_modules contract.
   */
  private async replacePermissionRows(tx: Prisma.TransactionClient, roleId: number, modules: string[]) {
    const clean = Array.from(new Set((modules ?? []).map((entry) => String(entry).trim()).filter(Boolean)));
    await tx.$executeRaw`DELETE FROM public.role_permissions WHERE role_id = ${BigInt(roleId)}`;
    if (clean.length === 0) return;
    await tx.$executeRaw`
      INSERT INTO public.role_permissions (role_id, permission)
      SELECT ${BigInt(roleId)}, entry
      FROM jsonb_array_elements_text(${JSON.stringify(clean)}::jsonb) AS entry
      ON CONFLICT (role_id, permission) DO NOTHING
    `;
  }
  createRole(data: Record<string, unknown>) {
    return prisma.$transaction(async (tx) => {
      const role = await tx.app_roles.create({ data: data as never });
      await this.replacePermissionRows(tx, Number(role.id), role.allowed_modules ?? []);
      return role;
    });
  }
  async updateRole(id: number, data: Record<string, unknown>) {
    if (!await prisma.app_roles.findUnique({ where: { id }, select: { id: true } })) throw new NotFoundError('Role not found');
    return prisma.$transaction(async (tx) => {
      const role = await tx.app_roles.update({ where: { id }, data: { ...data, updated_at: new Date() } as never });
      // Only rewrite the permission rows when the caller actually sent modules,
      // so a rename cannot wipe the granular matrix behind the role.
      if (Array.isArray(data.allowed_modules)) {
        await this.replacePermissionRows(tx, id, role.allowed_modules ?? []);
      }
      return role;
    });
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

/** Turns the RPC's SQLSTATEs into the API's typed errors. */
function mapPermissionWriteError(error: unknown): Error {
  const meta = (error as { meta?: { code?: string; message?: string } })?.meta;
  const code = meta?.code ?? '';
  const message = meta?.message || (error as Error)?.message || 'Failed to save permissions';

  if (code === '42501') return new ForbiddenError(message.replace(/^.*?ERROR:\s*/i, '').trim());
  if (code === 'P0002') return new NotFoundError('Role not found');
  if (code === 'P0004' || code === '22023') return new ValidationError(message.replace(/^.*?ERROR:\s*/i, '').trim());
  if (meta?.code) return new ValidationError(message.replace(/^.*?ERROR:\s*/i, '').trim());
  return error instanceof Error ? error : new Error(String(error));
}

export const adminRolesService = new AdminRolesService();
