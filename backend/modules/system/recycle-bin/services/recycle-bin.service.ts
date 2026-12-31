import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { prisma } from '../../../../config/database.js';
import { NotFoundError } from '../../../../utils/http-error.js';
import { BIN_TABLES, binScopeWhere, canPurge } from './recycle-bin-registry.js';
import { isBranchAdmin } from '../../../auth/policies/role-grant-policy.js';
import { resolveModuleAccess, type ModuleRole } from '../../../../services/module-access-policy.js';

type Delegate = {
  findMany(args: unknown): Promise<any[]>;
  findFirst(args: unknown): Promise<any>;
  updateMany(args: unknown): Promise<{ count: number }>;
  deleteMany(args: unknown): Promise<{ count: number }>;
};
type Tx = Prisma.TransactionClient;
const delegate = (client: Tx | typeof prisma, table: string) => (client as unknown as Record<string, Delegate>)[table];
const CASCADE_WINDOW_MS = 60_000;
const AUDIT_MODULE_ALIASES: Record<string, string> = {
  'it-management': 'it',
  'meeting-rooms': 'meeting_rooms',
  'onboarding-checklist': 'onboarding',
  training: 'tools',
  missions: 'tasks',
};
type CallerRole = ModuleRole & { name: string | null };
/** Audit entity_type used by the module's own delete, when it differs from the table name. */
const ENTITY_TYPE_ALIASES: Record<string, string> = { leave_requests: 'leave_request', missions: 'mission', time_requests: 'time_request' };
type BinId = bigint | string;

export class RecycleBinService {
  async findCallerRole(userId: string, email?: string) {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { name: true, branch_id: true, is_admin: true, allowed_modules: true, payroll_view_all_employees: true } } },
      orderBy: { updated_at: 'desc' },
    });
    return (assignment?.app_roles ?? null) as CallerRole | null;
  }

  async list(role: CallerRole | null, employeeId?: string, userBranchId?: string, requestedBranch?: string) {
    const branchAdmin = isBranchAdmin(role);
    const queries = Object.entries(BIN_TABLES).flatMap(([table, config]) => {
      const access = resolveModuleAccess(role, config.module, { employeeId, branchId: userBranchId });
      if (!canPurge(access, config, branchAdmin)) return [];
      const where = binScopeWhere(config, access, requestedBranch);
      if (!where) return [];
      return [{ table, config, where }];
    });

    const entries = await Promise.all(
      queries.map(async ({ table, config, where }) => [
        table,
        await delegate(prisma, table).findMany({
          where,
          select: config.select,
          orderBy: { deleted_at: 'desc' },
          take: 500,
        }),
      ] as const),
    );
    return Object.fromEntries(entries);
  }

  /**
   * One deleted item for the detail panel: the same fields the list shows (never the whole row, so nothing
   * the list hides leaks), plus the latest delete entry from the audit log with its reason when one was given.
   */
  async detail(table: string, id: BinId, where: object) {
    const config = BIN_TABLES[table];
    const row = await delegate(prisma, table).findFirst({ where: { AND: [where, { id }] }, select: config.select });
    if (!row) return null;
    const entry = await prisma.audit_logs.findFirst({
      where: { entity_type: { in: [table, ENTITY_TYPE_ALIASES[table] ?? table] }, entity_id: String(id), action: 'deleted' },
      orderBy: { created_at: 'desc' },
      select: { created_at: true, actor_name: true, actor_role: true, description: true, metadata: true },
    });
    const metadata = (entry?.metadata ?? {}) as Record<string, unknown>;
    return {
      row,
      deletion: entry && {
        at: entry.created_at, by: entry.actor_name, role: entry.actor_role, description: entry.description,
        reason: typeof metadata.reason === 'string' ? metadata.reason : null,
      },
    };
  }

  findTarget(table: string, id: BinId, where: object) {
    return delegate(prisma, table).findFirst({ where: { AND: [where, { id }] }, select: { id: true, deleted_at: true } });
  }

  private async audit(tx: Tx, req: Request, action: string, table: string, id: BinId, actorName: string) {
    const module = BIN_TABLES[table]?.module ?? 'settings';
    await tx.audit_logs.create({ data: {
      module: AUDIT_MODULE_ALIASES[module] ?? module, action: action === 'restored' ? 'updated' : 'deleted', entity_type: table, entity_id: String(id), actor_name: actorName,
      actor_role: req.user?.role || 'Staff', description: `${action === 'restored' ? 'Restored' : 'Permanently deleted'} ${table} ${id}`,
    } });
  }

  restore(req: Request, table: string, id: BinId, deletedAt: Date, actorName: string) {
    const since = new Date(deletedAt.getTime() - CASCADE_WINDOW_MS);
    const cleared = BIN_TABLES[table]?.noDeletedBy ? { deleted_at: null } : { deleted_at: null, deleted_by: null };
    return prisma.$transaction(async (tx) => {
      await delegate(tx, table).updateMany({ where: { id }, data: table === 'branches' ? { ...cleared, status: 'active' } : cleared });
      if (table === 'employees') {
        const emp = await tx.employees.findUnique({ where: { id: id as string }, select: { email: true } });
        if (emp?.email) await tx.user_role_assignments.updateMany({ where: { email: { equals: emp.email, mode: 'insensitive' }, deleted_at: { gte: since } }, data: cleared });
      }
      if (table === 'onboarding_requests') await tx.onboarding_checklist_tasks.updateMany({ where: { onboarding_request_id: id as string, deleted_at: { gte: since } }, data: cleared });
      if (table === 'branches') {
        const employees = await tx.employees.findMany({ where: { branch_id: id as string, deleted_at: { gte: since } }, select: { id: true, email: true } });
        await tx.employees.updateMany({ where: { id: { in: employees.map((employee) => employee.id) } }, data: { ...cleared, status: 'active' } });
        const emails = employees.map((employee) => employee.email).filter((email): email is string => Boolean(email));
        if (emails.length) await tx.user_role_assignments.updateMany({ where: { email: { in: emails, mode: 'insensitive' }, deleted_at: { gte: since } }, data: cleared });
        await tx.work_locations.updateMany({ where: { branch_id: id as string, deleted_at: { gte: since } }, data: { deleted_at: null } });
      }
      await this.audit(tx, req, 'restored', table, id, actorName);
    });
  }

  purge(req: Request, table: string, id: BinId, actorName: string) {
    return prisma.$transaction(async (tx) => {
      if (table === 'leave_requests') {
        await tx.$executeRaw`DELETE FROM public.leave_decision_events WHERE leave_request_id = ${id}::uuid`;
        await tx.$executeRaw`DELETE FROM public.leave_decision_policies WHERE leave_request_id = ${id}::uuid`;
      }
      if (table === 'it_assets') {
        await tx.it_asset_assignments.deleteMany({ where: { asset_id: id as string } });
      }
      if (table === 'employees') {
        const emp = await tx.employees.findUnique({ where: { id: id as string }, select: { email: true } });
        if (emp?.email) await tx.user_role_assignments.deleteMany({ where: { email: { equals: emp.email, mode: 'insensitive' }, deleted_at: { not: null } } });
      }
      if (table === 'onboarding_requests') {
        await tx.onboarding_checklist_tasks.deleteMany({ where: { onboarding_request_id: id as string } });
        await tx.onboarding_documents.deleteMany({ where: { onboarding_request_id: id as string } });
      }
      const result = await delegate(tx, table).deleteMany({ where: { id, deleted_at: { not: null } } });
      if (result.count !== 1) throw new NotFoundError('Item not found in the recycle bin');
      await this.audit(tx, req, 'deleted', table, id, actorName);
    });
  }
}

export const recycleBinService = new RecycleBinService();
