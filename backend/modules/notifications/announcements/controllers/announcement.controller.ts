import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../../controllers/base.controller.js';
import { announcementService, AnnouncementService } from '../services/announcement.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { z } from 'zod';
import { getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { actorDisplayName } from '../../../../services/actor-name.js';

const announcementId = z.uuid();

export class AnnouncementController extends BaseController {
  constructor(private readonly service: AnnouncementService = announcementService) { super(); }

  private async requireVisibleAnnouncement(req: Request, id: string) {
    const announcement = await this.service.getAccessMetadata(id);
    if (!announcement) throw new NotFoundError('Announcement not found');
    const access = await getModuleAccess(req, 'announcements');
    const allowedBranch = access.branchId ?? req.user?.branchId ?? null;
    const inBranch = announcement.branch_id === null || access.global || announcement.branch_id === allowedBranch;
    const visibleToRole = access.hasModule || announcement.visible_to === 'all' || announcement.visible_to === 'hq';
    if (!inBranch || !visibleToRole) throw new ForbiddenError('You cannot access this announcement');
    return { announcement, access };
  }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.uuid() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('A valid branch ID is required', z.flattenError(query.error));
      const access = await getModuleAccess(req, 'announcements');
      const allowedBranch = access.branchId ?? req.user?.branchId ?? null;
      if (!access.global && (!allowedBranch || query.data.branchId !== allowedBranch)) {
        throw new ForbiddenError('You cannot access announcements for this branch');
      }
      return this.ok(res, await this.service.listForBranch(query.data.branchId, access.hasModule));
    } catch (error) { next(error); }
  };

  acknowledgements = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      return this.ok(res, await this.service.getAcknowledgedIds(req.user.id));
    } catch (error) { next(error); }
  };

  save = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({ title: z.string().trim().min(1).max(300), content: z.string().max(20000), category: z.string().trim().max(100), priority: z.enum(['urgent', 'high', 'normal']), urgent_alert_hours: z.number().int().min(1).max(168), pinned: z.boolean(), visible_to: z.enum(['all', 'hq', 'management']), author_name: z.string().max(200).optional(), author_role: z.string().max(200).optional(), branch_id: z.uuid().nullable() }).strict();
      const body = schema.safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid announcement', z.flattenError(body.error));
      const access = await getModuleAccess(req, 'announcements');
      if (!access.hasModule || !canAccessRecord(access, { branchId: body.data.branch_id }, { allowOwn: false })) throw new ForbiddenError();
      if ((req.params.id as string) && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test((req.params.id as string))) throw new ValidationError('Invalid announcement ID');
      if ((req.params.id as string)) {
        const existing = await this.service.getAccessMetadata((req.params.id as string));
        if (!existing) throw new NotFoundError('Announcement not found');
        if (!canAccessRecord(access, { branchId: existing.branch_id }, { allowOwn: false })) throw new ForbiddenError();
      }
      const { author_name: _authorName, author_role: _authorRole, ...fields } = body.data;
      const payload = req.params.id ? fields : { ...fields, author_name: await actorDisplayName(req), author_role: req.user?.role || 'Staff' };
      return this.ok(res, await this.service.save(payload, (req.params.id as string), req.user?.id));
    } catch (error) { next(error); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!announcementId.safeParse(req.params.id).success) throw new ValidationError('Invalid announcement ID');
      const access = await getModuleAccess(req, 'announcements');
      const existing = await this.service.getAccessMetadata((req.params.id as string));
      if (!existing) throw new NotFoundError('Announcement not found');
      if (!access.hasModule || !canAccessRecord(access, { branchId: existing.branch_id }, { allowOwn: false })) throw new ForbiddenError();
      return this.ok(res, await this.service.remove((req.params.id as string), req.user?.email || req.user!.id));
    } catch (error) { next(error); }
  };

  getUrgent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      const access = await getModuleAccess(req, 'announcements');
      return this.ok(res, await this.service.getUrgentForUser(req.user.id, req.user.branchId, access.hasModule));
    } catch (error) { next(error); }
  };

  acknowledge = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = (req.params.id as string);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ValidationError('Invalid announcement ID');
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      await this.requireVisibleAnnouncement(req, id);
      await this.service.acknowledge(id, req.user.id);
      return this.ok(res, { announcement_id: id });
    } catch (error) { next(error); }
  };

  incrementView = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = (req.params.id as string);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ValidationError('Invalid announcement ID');
      await this.requireVisibleAnnouncement(req, id);
      const result = await this.service.incrementView(id);
      if (!result) return res.status(404).json({ success: false, message: 'Announcement not found' });
      return this.ok(res, result);
    } catch (error) { next(error); }
  };

  setPinned = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = (req.params.id as string);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ValidationError('Invalid announcement ID');
      if (typeof req.body?.pinned !== 'boolean') throw new ValidationError('pinned must be a boolean');
      const { announcement, access } = await this.requireVisibleAnnouncement(req, id);
      if (!access.hasModule || !canAccessRecord(access, { branchId: announcement.branch_id }, { allowOwn: false })) {
        throw new ForbiddenError('Announcement management access is required');
      }
      return this.ok(res, await this.service.setPinned(id, req.body.pinned));
    } catch (error) { next(error); }
  };
}

export const announcementController = new AnnouncementController();
