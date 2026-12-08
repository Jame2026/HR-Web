import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { adminRolesService, AdminRolesService } from '../services/admin-roles.service.js';
import { parseModelData } from '../../../services/model-fields.js';
import { isBranchAdmin, isGlobalAdmin, type GrantRole } from '../policies/role-grant-policy.js';
import { ForbiddenError, UnauthorizedError, ValidationError } from '../../../utils/http-error.js';

const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_key, item) => typeof item === 'bigint' ? Number(item) : item));
const ROLE_PROTECTED = ['id', 'created_at', 'updated_at'];

// The matrix sends the diff it computed, never the whole checked set.
const permissionDiffSchema = z.object({
  grants: z.array(z.string().trim().min(1).max(200)).max(5000).optional(),
  revokes: z.array(z.string().trim().min(1).max(200)).max(5000).optional(),
}).strict();

export class AdminRolesController extends BaseController {
  constructor(private readonly service: AdminRolesService = adminRolesService) { super(); }

  private async callerRole(req: Request): Promise<GrantRole | null> {
    if (!req.user?.id) throw new UnauthorizedError();
    return this.service.callerRole(req.user.id, req.user.email, req.user.role);
  }
  private async requireManager(req: Request) {
    const role = await this.callerRole(req);
    if (!isGlobalAdmin(role) && !isBranchAdmin(role)) throw new ForbiddenError('Administrator access required');
    return role!;
  }
  private async requireGlobal(req: Request) {
    const role = await this.callerRole(req);
    if (!isGlobalAdmin(role)) throw new ForbiddenError('Only a global administrator can change role definitions');
    return role!;
  }
  private roleId(raw: string) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) throw new ValidationError('Invalid role ID');
    return id;
  }

  listRoles = async (req: Request, res: Response, next: NextFunction) => {
    try { await this.requireManager(req); return this.ok(res, plain(await this.service.listRoles())); }
    catch (error) { next(error); }
  };
  createRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.requireGlobal(req);
      const { data, errors } = parseModelData('app_roles', req.body, { mode: 'create', protected: ROLE_PROTECTED });
      if (errors.length) throw new ValidationError('Invalid role', { errors });
      return this.created(res, plain(await this.service.createRole(data)));
    } catch (error) { next(error); }
  };
  updateRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.requireGlobal(req);
      const id = this.roleId((req.params.id as string));
      const { data, errors } = parseModelData('app_roles', req.body, { mode: 'update', protected: ROLE_PROTECTED });
      if (errors.length) throw new ValidationError('Invalid role update', { errors });
      return this.ok(res, plain(await this.service.updateRole(id, data)));
    } catch (error) { next(error); }
  };
  /**
   * Applies a grant/revoke diff for one role through a single transactional RPC.
   * Global administrators only; the database repeats that check and also rejects
   * writes to the locked Super Admin role.
   */
  updatePermissions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.requireGlobal(req);
      const id = this.roleId((req.params.id as string));
      const parsed = permissionDiffSchema.safeParse(req.body ?? {});
      if (!parsed.success) throw new ValidationError('Invalid permission diff', { errors: parsed.error.issues });
      const grants = parsed.data.grants ?? [];
      const revokes = parsed.data.revokes ?? [];
      if (grants.length === 0 && revokes.length === 0) {
        throw new ValidationError('Nothing to save');
      }
      const saved = await this.service.updatePermissions(id, grants, revokes, {
        userId: req.user?.id ?? null,
        email: req.user?.email ?? null,
      });
      return this.ok(res, { id, ...saved });
    } catch (error) { next(error); }
  };
  deleteRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const caller = await this.requireGlobal(req);
      const id = this.roleId((req.params.id as string));
      if (caller.id != null && Number(caller.id) === id) throw new ForbiddenError('You cannot delete the role you hold');
      await this.service.deleteRole(id);
      return this.ok(res, { id });
    } catch (error) { next(error); }
  };
  listAssignments = async (req: Request, res: Response, next: NextFunction) => {
    try { const role = await this.requireManager(req); return this.ok(res, plain(await this.service.listAssignments(role))); }
    catch (error) { next(error); }
  };
  listPasswordResetRequests = async (req: Request, res: Response, next: NextFunction) => {
    try { await this.requireManager(req); return this.ok(res, plain(await this.service.listPasswordResetRequests())); }
    catch (error) { next(error); }
  };
  deletePasswordResetRequest = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.requireManager(req);
      const id = z.uuid().safeParse((req.params.id as string));
      if (!id.success) throw new ValidationError('Invalid request ID');
      await this.service.deletePasswordResetRequest(id.data, req.user?.email || req.user?.id || null);
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
}

export const adminRolesController = new AdminRolesController();
