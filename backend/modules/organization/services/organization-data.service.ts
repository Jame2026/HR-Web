import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../utils/http-error.js';

type Delegate = Record<string, (...args: any[]) => Promise<any>>;
const model = (name: string) => (prisma as unknown as Record<string, Delegate>)[name];

/** Persistence boundary for organization configuration APIs. */
export class OrganizationDataService {
  findFirst(name: string, args: unknown): Promise<any> { return model(name).findFirst(args); }
  findMany(name: string, args: unknown): Promise<any[]> { return model(name).findMany(args); }
  groupBy(name: string, args: unknown): Promise<any[]> { return model(name).groupBy(args); }
  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>, options?: { maxWait?: number; timeout?: number; isolationLevel?: Prisma.TransactionIsolationLevel }): Promise<T> { return prisma.$transaction(work, options); }

  createWithAudit(entity: string, data: Record<string, unknown>, audit: { actorName: string; actorRole: string; entityType: string; description: string }) {
    return prisma.$transaction(async (tx) => {
      const delegate = (tx as unknown as Record<string, any>)[entity];
      const item = await delegate.create({ data });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: audit.entityType, entity_id: item.id, actor_name: audit.actorName, actor_role: audit.actorRole, description: audit.description } });
      return item;
    });
  }

  updateWithAudit(entity: string, id: string, data: Record<string, unknown>, notFound: string, audit: { actorName: string; actorRole: string; entityType: string; description: string }) {
    return prisma.$transaction(async (tx) => {
      const delegate = (tx as unknown as Record<string, any>)[entity];
      const result = await delegate.updateMany({ where: { id, deleted_at: null }, data });
      if (!result.count) throw new NotFoundError(notFound);
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: audit.entityType, entity_id: id, actor_name: audit.actorName, actor_role: audit.actorRole, description: audit.description } });
      return delegate.findUniqueOrThrow({ where: { id } });
    });
  }

  softDeleteWithAudit(
    entity: string,
    id: string,
    notFound: string,
    audit: { actorName: string; actorRole: string; entityType: string; description: string },
    options: { idempotent?: boolean } = {},
  ) {
    return prisma.$transaction(async (tx) => {
      const delegate = (tx as unknown as Record<string, any>)[entity];
      const result = await delegate.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) {
        const alreadyExists = options.idempotent
          ? await delegate.findUnique({ where: { id }, select: { id: true } })
          : null;
        if (alreadyExists) return false;
        throw new NotFoundError(notFound);
      }
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: audit.entityType, entity_id: id, actor_name: audit.actorName, actor_role: audit.actorRole, description: audit.description } });
      return true;
    });
  }

  createManyPositions(positions: Record<string, unknown>[], actorName: string, actorRole: string) {
    return prisma.$transaction(async (tx) => {
      const created = [];
      for (const position of positions) {
        const item = await tx.positions.create({ data: { ...position, branch_id: null } as unknown as Prisma.positionsCreateInput });
        created.push(item);
        await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'position', entity_id: item.id, actor_name: actorName, actor_role: actorRole, description: 'Imported position' } });
      }
      return created;
    });
  }

  softDeletePositions(ids: string[], actorName: string, actorRole: string) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.positions.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true } });
      if (existing.length !== ids.length) throw new NotFoundError('One or more positions were not found');
      const deletedAt = new Date();
      await tx.positions.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: deletedAt, updated_at: deletedAt } });
      for (const item of existing) await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'position', entity_id: item.id, actor_name: actorName, actor_role: actorRole, description: 'Deleted position' } });
      return existing.map(({ id }) => id);
    });
  }

  grantUnityAccess(input: { receiptId: string; requestHash: string; appId: bigint; employeeIds: string[]; employeeScope: Record<string, unknown>; accessLevel: 'user' | 'admin' | 'viewer'; actorId: string; actorName: string; actorRole: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${input.receiptId}, 0))`;
      const apps = await tx.$queryRaw<Array<{ id: bigint }>>`SELECT id FROM public.unity_apps WHERE id = ${input.appId} AND deleted_at IS NULL FOR UPDATE`;
      if (!apps.length) throw new NotFoundError('App not found');
      const employees = await tx.employees.findMany({ where: { AND: [{ id: { in: input.employeeIds }, deleted_at: null }, input.employeeScope] }, select: { id: true } });
      if (employees.length !== input.employeeIds.length) throw new ForbiddenError('One or more employees are unavailable or outside your scope');
      const previous = await tx.audit_logs.findFirst({ where: { entity_type: 'unity_access_request', entity_id: input.receiptId }, select: { metadata: true } });
      if (previous) {
        const metadata = previous.metadata;
        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || metadata.request_hash !== input.requestHash) throw new ConflictError('This Idempotency-Key was already used for another request');
        return;
      }
      for (const employeeId of input.employeeIds) {
        const existing = await tx.app_access.findFirst({ where: { app_id: input.appId, employee_id: employeeId, is_active: true }, select: { id: true, access_level: true } });
        if (existing) {
          if (existing.access_level !== input.accessLevel) throw new ConflictError('Employee already has another access level; revoke it before granting a new level');
          continue;
        }
        await tx.app_access.create({ data: { app_id: input.appId, employee_id: employeeId, access_level: input.accessLevel, granted_by: input.actorName } });
      }
      await tx.audit_logs.create({ data: { module: 'unity-apps', action: 'created', entity_type: 'unity_access_request', entity_id: input.receiptId, actor_name: input.actorName, actor_role: input.actorRole, description: 'Granted Unity app access', metadata: { request_hash: input.requestHash, actor_id: input.actorId, app_id: String(input.appId), employee_ids: input.employeeIds, access_level: input.accessLevel } } });
    }, { timeout: 10000 });
  }

  revokeUnityAccess(input: { receiptId: string; requestHash: string; appId: bigint; accessId: bigint; employeeScope: Record<string, unknown>; actorId: string; actorName: string; actorRole: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${input.receiptId}, 0))`;
      const apps = await tx.$queryRaw<Array<{ id: bigint }>>`SELECT id FROM public.unity_apps WHERE id = ${input.appId} AND deleted_at IS NULL FOR UPDATE`;
      if (!apps.length) throw new NotFoundError('App not found');
      const row = await tx.app_access.findFirst({ where: { id: input.accessId, app_id: input.appId, employees: { deleted_at: null, ...input.employeeScope } }, select: { id: true, employee_id: true } });
      if (!row) throw new NotFoundError('App access not found');
      const previous = await tx.audit_logs.findFirst({ where: { entity_type: 'unity_access_request', entity_id: input.receiptId }, select: { metadata: true } });
      if (previous) {
        const metadata = previous.metadata;
        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || metadata.request_hash !== input.requestHash) throw new ConflictError('This Idempotency-Key was already used for another request');
        return;
      }
      await tx.app_access.updateMany({ where: { app_id: input.appId, employee_id: row.employee_id, is_active: true }, data: { is_active: false } });
      await tx.audit_logs.create({ data: { module: 'unity-apps', action: 'updated', entity_type: 'unity_access_request', entity_id: input.receiptId, actor_name: input.actorName, actor_role: input.actorRole, description: 'Revoked Unity app access', metadata: { request_hash: input.requestHash, actor_id: input.actorId, app_id: String(input.appId), access_id: String(input.accessId), employee_id: row.employee_id } } });
    }, { timeout: 10000 });
  }
}

export const organizationDataService = new OrganizationDataService();
