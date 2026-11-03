import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { announcementService, AnnouncementService } from '../services/announcement.service.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

export class AnnouncementController extends BaseController {
  constructor(private service: AnnouncementService = announcementService) { super(); }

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
}

export const announcementController = new AnnouncementController();
