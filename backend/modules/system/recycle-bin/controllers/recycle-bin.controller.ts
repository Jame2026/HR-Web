import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { adminAuthService } from '../../../auth/services/admin-auth.service.js';
import { resolveModuleAccess } from '../../../../services/module-access-policy.js';
import { BIN_TABLES, binScopeWhere, canPurge, isBinTable } from '../services/recycle-bin-registry.js';
import { isBranchAdmin } from '../../../auth/policies/role-grant-policy.js';
import { recycleBinService, type RecycleBinService } from '../services/recycle-bin.service.js';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../../../../utils/http-error.js';

type BinId = bigint | string;
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_key, entry) => {
  if (typeof entry !== 'bigint') return entry;
  const num = Number(entry);
  return Number.isSafeInteger(num) ? num : entry.toString();
}));

function isForeignKeyConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const value = error as { code?: unknown; meta?: { code?: unknown; driverAdapterError?: { cause?: { code?: unknown } } }; message?: unknown };
  return value.code === 'P2003'
    || value.meta?.code === '23503'
    || value.meta?.driverAdapterError?.cause?.code === '23503'
    || (typeof value.message === 'string' && /foreign key constraint/i.test(value.message));
}

export class RecycleBinController {
  constructor(private readonly service: RecycleBinService = recycleBinService) {}

  private parseTarget(req: Request) {
    const { table, id } = req.params as { table: string; id: string };
    if (!isBinTable(table)) throw new NotFoundError('Unknown recycle bin table');
    const config = BIN_TABLES[table];
    if (config.bigintId) {
      if (!/^\d{1,18}$/.test(id)) throw new ValidationError('Invalid ID');
      return { table, config, id: BigInt(id) as BinId };
    }
    const uuid = z.uuid().safeParse(id);
    if (!uuid.success) throw new ValidationError('Invalid ID');
    return { table, config, id: uuid.data as BinId };
  }

  private async loadTarget(req: Request) {
    const target = this.parseTarget(req);
    if (!req.user?.id) throw new UnauthorizedError();
    const role = await this.service.findCallerRole(req.user.id, req.user.email);
    const access = resolveModuleAccess(role, target.config.module, { employeeId: req.user.employeeId, branchId: req.user.branchId });
    const where = binScopeWhere(target.config, access);
    if (!where) throw new ForbiddenError('Access to this recycle bin item is not permitted');
    const row = await this.service.findTarget(target.table, target.id, where);
    if (!row) throw new NotFoundError('Item not found in the recycle bin');
    return { ...target, role, access, deletedAt: row.deleted_at as Date };
  }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branch = z.uuid().optional().safeParse(typeof req.query.branchId === 'string' && req.query.branchId ? req.query.branchId : undefined);
      if (!branch.success) throw new ValidationError('Invalid branchId');
      if (!req.user?.id) throw new UnauthorizedError();
      const role = await this.service.findCallerRole(req.user.id, req.user.email);
      const data = await this.service.list(role, req.user.employeeId, req.user.branchId, branch.data);
      res.set('Cache-Control', 'private, no-store');
      return res.json({ success: true, data: plain(data) });
    } catch (error) { next(error); }
  };

  /** Same access rule as restore: the caller must be allowed to see this deleted item. */
  detail = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const target = this.parseTarget(req);
      if (!req.user?.id) throw new UnauthorizedError();
      const role = await this.service.findCallerRole(req.user.id, req.user.email);
      const access = resolveModuleAccess(role, target.config.module, { employeeId: req.user.employeeId, branchId: req.user.branchId });
      const where = binScopeWhere(target.config, access);
      if (!where) throw new ForbiddenError('Access to this recycle bin item is not permitted');
      const data = await this.service.detail(target.table, target.id, where);
      if (!data) throw new NotFoundError('Item not found in the recycle bin');
      res.set('Cache-Control', 'private, no-store');
      return res.json({ success: true, data: plain(data) });
    } catch (error) { next(error); }
  };

  restore = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const target = this.parseTarget(req);
      if (target.table === 'user_role_assignments') {
        await adminAuthService.manageRole(req.user!.id, req.user!.email, { action: 'restore_assignment', assignmentId: Number(target.id) });
        return res.json({ success: true, data: { id: Number(target.id) } });
      }
      const item = await this.loadTarget(req);
      if (!canPurge(item.access, item.config, isBranchAdmin(item.role))) throw new ForbiddenError('Only an administrator can restore items');
      await this.service.restore(req, item.table, item.id, item.deletedAt);
      return res.json({ success: true, data: { id: item.id } });
    } catch (error) { next(error); }
  };

  purge = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const target = this.parseTarget(req);
      if (target.table === 'user_role_assignments') {
        await adminAuthService.manageRole(req.user!.id, req.user!.email, { action: 'delete_user_forever', assignmentId: Number(target.id) });
        return res.json({ success: true, data: { id: Number(target.id) } });
      }
      const item = await this.loadTarget(req);
      if (!canPurge(item.access, item.config, isBranchAdmin(item.role))) throw new ForbiddenError('Only an administrator can permanently delete items');
      try { await this.service.purge(req, item.table, item.id); }
      catch (error) {
        if (isForeignKeyConstraintError(error)) throw new ConflictError('Other records still point to this item; restore it or remove those records first');
        throw error;
      }
      return res.json({ success: true, data: { id: item.id } });
    } catch (error) { next(error); }
  };
}

export const recycleBinController = new RecycleBinController();
