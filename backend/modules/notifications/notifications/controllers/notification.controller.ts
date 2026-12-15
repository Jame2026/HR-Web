import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../../controllers/base.controller.js';
import { notificationService, NotificationService } from '../services/notification.service.js';
import { getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';

const RESERVED_SOURCES = new Set(['system', 'password_reset']);

const schema = z.object({
  title: z.string().trim().min(1).max(500), message: z.string().max(4000).optional(),
  type: z.enum(['info', 'warning', 'success', 'error']).default('info'), source: z.string().trim().max(100).default('employees'),
  entity_id: z.uuid().nullable().optional(), recipient_user_id: z.string().max(255).nullable().optional(),
  branch_id: z.uuid().nullable().optional(),
}).strict();

export class NotificationController extends BaseController {
  constructor(private readonly service: NotificationService = notificationService) { super(); }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ unread: z.enum(['true', 'false']).optional(), limit: z.coerce.number().int().min(1).max(100).optional(), entityId: z.uuid().optional(), since: z.iso.datetime({ offset: true }).optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid notification filters', z.flattenError(query.error));
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      const rows = await this.service.list(req.user.id, req.user.branchId, { unread: query.data.unread === 'true', entityId: query.data.entityId, since: query.data.since ? new Date(query.data.since) : undefined, limit: query.data.limit || 40 });
      return this.ok(res, rows);
    } catch (error) { next(error); }
  };

  markOneRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid notification ID');
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      const access = await getModuleAccess(req, 'notifications');
      return this.ok(res, await this.service.markRead(id.data, req.user.id, req.user.branchId, access));
    } catch (error) { next(error); }
  };

  markRead = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idSchema = z.uuid();
      const body = z.object({ ids: z.array(idSchema).max(1000).optional(), all: z.boolean().optional() }).strict().safeParse(req.body);
      if (!body.success || (!body.data.all && !body.data.ids?.length)) throw new ValidationError('Provide ids or all: true');
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      const access = await getModuleAccess(req, 'notifications');
      const result = await this.service.markVisibleRead(req.user.id, req.user.branchId, access, body.data.ids, body.data.all);
      return this.ok(res, { count: result.count });
    } catch (error) { next(error); }
  };

  removeMany = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ ids: z.array(z.uuid()).min(1).max(1000) }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Provide notification ids');
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      const access = await getModuleAccess(req, 'notifications');
      const result = await this.service.deleteNotifications(body.data.ids, req.user.id, access);
      return this.ok(res, { count: result.count });
    } catch (error) { next(error); }
  };

  registerFcmToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ token: z.string().trim().min(1).max(4096), device_type: z.string().trim().max(32).default('web') }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('A valid push token is required');
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      return this.ok(res, await this.service.registerFcmToken(req.user.id, body.data.token, body.data.device_type));
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid notification');
      const user = req.user;
      if (!user?.id) throw new ForbiddenError('Authenticated user is required');
      if (RESERVED_SOURCES.has(parsed.data.source)) throw new ForbiddenError('This notification source is reserved for the system');
      const access = await getModuleAccess(req, 'notifications');
      const isPersonal = Boolean(parsed.data.recipient_user_id);
      const branch_id = parsed.data.branch_id ?? (isPersonal ? null : user.branchId ?? null);
      if (!isPersonal && (!access.hasModule || !canAccessRecord(access, { branchId: branch_id }, { allowOwn: false }))) {
        throw new ForbiddenError('Only notification managers can broadcast to this audience');
      }
      return this.created(res, await this.service.create({ ...parsed.data, branch_id }));
    } catch (error) { next(error); }
  };
}

export const notificationController = new NotificationController();
