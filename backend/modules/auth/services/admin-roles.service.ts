import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { isGlobalAdmin, type GrantRole } from '../policies/role-grant-policy.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { withRbacCaller, type RbacActor } from './rbac-rls.js';
import { loadCompanyMembership, managedCompanyId } from './account-access.js';

interface RolePermissionRow {
  role_id: bigint | number;
  permission: string;
}

export interface SavedRolePermissions {
  allowed_modules: string[];
  permissions: string[];
}

type RoleRow = { id: bigint; name: string; is_admin: boolean | null; branch_id: string | null; allowed_modules: string[] };

const plainJson = (value: unknown) => JSON.parse(JSON.stringify(value, (_key, item) => typeof item === 'bigint' ? Number(item) : item));

/** Super Admin (admin, no branch) is locked; update_role_permissions() and the RLS policies refuse it too. */
const isLockedRole = (role: Pick<RoleRow, 'is_admin' | 'branch_id'>) => Boolean(role.is_admin) && role.branch_id === null;

async function auditRole(
  tx: Prisma.TransactionClient,
  actor: RbacActor,
  action: 'created' | 'updated' | 'deleted',
  roleId: bigint | number,
  description: string,
  before: unknown,
  after: unknown,
) {
  await tx.audit_logs.create({
    data: {
      module: 'roles',
      action,
      entity_type: 'app_role',
      actor_name: actor.email || actor.id,
      actor_role: actor.role || null,
      description,
      metadata: plainJson({ role_id: roleId, actor_user_id: actor.id, before, after }),
    },
  });
}

export class AdminRolesService {
  /** Only a live role assignment grants admin access; the employee's job title never does. */
  async callerRole(userId: string, email: string | undefined): Promise<GrantRole | null> {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] },
      include: { app_roles: true }, orderBy: { updated_at: 'desc' },
    });
    return (assignment?.app_roles as unknown as GrantRole | undefined) ?? null;
  }

  listRoles(actor: RbacActor, caller: GrantRole) {
    const companyId = managedCompanyId(caller);
    return withRbacCaller(actor, async (tx) => {
      // Group-wide roles stay visible; another company's roles do not.
      const where = companyId ? { OR: [{ branch_id: companyId }, { branch_id: null }] } : {};
      const roles = await tx.app_roles.findMany({ where, orderBy: { id: 'asc' } });
      const rows = await tx.$queryRaw<RolePermissionRow[]>`SELECT role_id, permission FROM public.role_permissions`;

      const byRole = new Map<number, string[]>();
      for (const row of rows) {
        const roleId = Number(row.role_id);
        const list = byRole.get(roleId);
        if (list) list.push(row.permission);
        else byRole.set(roleId, [row.permission]);
      }

      return roles.map((role) => ({
        ...role,
        permissions: (byRole.get(Number(role.id)) ?? role.allowed_modules ?? []).slice().sort((a, b) => a.localeCompare(b)),
      }));
    });
  }

  async updatePermissions(id: number, grants: string[], revokes: string[], actor: RbacActor): Promise<SavedRolePermissions> {
    try {
      return await withRbacCaller(actor, async (tx) => {
        const rows = await tx.$queryRaw<SavedRolePermissions[]>`
          SELECT allowed_modules, permissions
          FROM public.update_role_permissions(
            ${BigInt(id)},
            ${JSON.stringify(grants ?? [])}::jsonb,
            ${JSON.stringify(revokes ?? [])}::jsonb,
            ${actor.id},
            ${actor.email ?? null}
          )
        `;
        const saved = rows[0];
        if (!saved) throw new ValidationError('The permission change was not saved');
        return { allowed_modules: saved.allowed_modules ?? [], permissions: saved.permissions ?? [] };
      });
    } catch (error) {
      throw mapPermissionWriteError(error);
    }
  }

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

  createRole(data: Record<string, unknown>, actor: RbacActor) {
    return withRbacCaller(actor, async (tx) => {
      const role = await tx.app_roles.create({ data: data as never });
      await this.replacePermissionRows(tx, Number(role.id), role.allowed_modules ?? []);
      await auditRole(tx, actor, 'created', role.id, `Created role "${role.name}"`, null, role);
      return role;
    });
  }

  updateRole(id: number, data: Record<string, unknown>, actor: RbacActor) {
    return withRbacCaller(actor, async (tx) => {
      const before = await tx.app_roles.findUnique({ where: { id } });
      if (!before) throw new NotFoundError('Role not found');
      if (isLockedRole(before)) throw new ForbiddenError('The Super Admin role is locked');
      const role = await tx.app_roles.update({ where: { id }, data: { ...data, updated_at: new Date() } as never });
      if (Array.isArray(data.allowed_modules)) {
        await this.replacePermissionRows(tx, id, role.allowed_modules ?? []);
      }
      await auditRole(tx, actor, 'updated', id, `Updated role "${role.name}"`, before, role);
      return role;
    });
  }

  deleteRole(id: number, actor: RbacActor) {
    return withRbacCaller(actor, async (tx) => {
      const before = await tx.app_roles.findUnique({ where: { id } });
      if (!before) throw new NotFoundError('Role not found');
      if (isLockedRole(before)) throw new ForbiddenError('The Super Admin role is locked');
      const inUse = await tx.user_role_assignments.count({ where: { role_id: id, deleted_at: null } });
      if (inUse) throw new ConflictError(`Role is assigned to ${inUse} user(s); reassign them first`);
      await tx.app_roles.delete({ where: { id } });
      await auditRole(tx, actor, 'deleted', id, `Deleted role "${before.name}"`, before, null);
    });
  }

  async listAssignments(role: GrantRole, actor: RbacActor) {
    const global = isGlobalAdmin(role);
    const branchEmails = global ? [] : (await prisma.employees.findMany({ where: { branch_id: role.branch_id, deleted_at: null, email: { not: null } }, select: { email: true } })).map((employee) => employee.email!);
    return withRbacCaller(actor, (tx) => tx.user_role_assignments.findMany({
      where: global ? {} : { OR: [{ app_roles: { branch_id: role.branch_id } }, { email: { in: branchEmails, mode: 'insensitive' } }] },
      include: { app_roles: { select: { id: true, name: true, color: true, is_admin: true, branch_id: true, work_location_id: true } } },
      orderBy: { created_at: 'desc' }, take: 5000,
    }));
  }

  async listPasswordResetRequests(actor: RbacActor, caller: GrantRole) {
    const companyId = managedCompanyId(caller);
    const isMember = companyId ? await loadCompanyMembership(companyId) : null;
    const requests = await withRbacCaller(actor, (tx) => tx.password_reset_requests.findMany({ where: { deleted_at: null }, orderBy: { requested_at: 'desc' }, take: isMember ? 1000 : 50,
      select: { id: true, email: true, status: true, requested_at: true, acted_at: true } }));
    return isMember ? requests.filter((row) => isMember({ email: row.email })).slice(0, 50) : requests;
  }

  async deletePasswordResetRequest(id: string, actor: RbacActor, caller: GrantRole) {
    const companyId = managedCompanyId(caller);
    const isMember = companyId ? await loadCompanyMembership(companyId) : null;
    return withRbacCaller(actor, async (tx) => {
      if (isMember) {
        const request = await tx.password_reset_requests.findFirst({ where: { id, deleted_at: null }, select: { email: true } });
        if (!request || !isMember({ email: request.email })) throw new NotFoundError('Request not found');
      }
      const result = await tx.password_reset_requests.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: actor.email || actor.id } });
      if (!result.count) throw new NotFoundError('Request not found');
    });
  }
}

/** Turns the RPC's SQLSTATEs into the API's typed errors. */
function mapPermissionWriteError(error: unknown): Error {
  if (error instanceof ForbiddenError || error instanceof NotFoundError || error instanceof ValidationError) return error;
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
