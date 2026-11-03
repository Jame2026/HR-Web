import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { announcementService, AnnouncementService } from '../services/announcement.service.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';
import { z } from 'zod';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';

export class AnnouncementController extends BaseController {
  constructor(private service: AnnouncementService = announcementService) { super(); }

  save = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const schema = z.object({ title: z.string().trim().min(1).max(300), content: z.string(), category: z.string(), priority: z.enum(['urgent', 'high', 'normal']), urgent_alert_hours: z.number().int().min(1).max(168), pinned: z.boolean(), visible_to: z.enum(['all', 'hq', 'management']), author_name: z.string(), author_role: z.string(), branch_id: z.string().uuid().nullable() }).strict();
      const body = schema.safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid announcement', body.error.flatten());
      const access = await getModuleAccess(req, 'announcements');
      if (!access.hasModule || !canAccessRecord(access, { branchId: body.data.branch_id }, { allowOwn: false })) throw new ForbiddenError();
      if (req.params.id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) throw new ValidationError('Invalid announcement ID');
      if (req.params.id) {
        const existingBranch = await this.service.getBranchId(req.params.id);
        if (!canAccessRecord(access, { branchId: existingBranch }, { allowOwn: false })) throw new ForbiddenError();
      }
      return this.ok(res, await this.service.save(body.data, req.params.id, req.user?.id));
    } catch (error) { next(error); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.params.id) throw new ValidationError('Announcement ID is required');
      const access = await getModuleAccess(req, 'announcements');
      const branchId = await this.service.getBranchId(req.params.id);
      if (!access.hasModule || !canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
      return this.ok(res, await this.service.remove(req.params.id, req.user?.email || req.user!.id));
    } catch (error) { next(error); }
  };

  getUrgent = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      return this.ok(res, await this.service.getUrgentForUser(req.user.id, req.user.branchId));
    } catch (error) { next(error); }
  };

  acknowledge = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ValidationError('Invalid announcement ID');
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      await this.service.acknowledge(id, req.user.id);
      return this.ok(res, { announcement_id: id });
    } catch (error) { next(error); }
  };

  incrementView = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ValidationError('Invalid announcement ID');
      const result = await this.service.incrementView(id);
      if (!result) return res.status(404).json({ success: false, message: 'Announcement not found' });
      return this.ok(res, result);
    } catch (error) { next(error); }
  };

  setPinned = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new ValidationError('Invalid announcement ID');
      if (typeof req.body?.pinned !== 'boolean') throw new ValidationError('pinned must be a boolean');
      return this.ok(res, await this.service.setPinned(id, req.body.pinned));
    } catch (error) { next(error); }
  };
}

export const announcementController = new AnnouncementController();
