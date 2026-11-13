import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { onboardingReadService, OnboardingReadService } from '../services/onboarding-read.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

export class OnboardingReadController extends BaseController {
  constructor(private readonly service: OnboardingReadService = onboardingReadService) { super(); }
  activity = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid ID');
      const rows = await this.service.activity(id.data, await getModuleAccess(req, 'onboarding'));
      if (rows === null) throw new ForbiddenError();
      return this.ok(res, rows);
    } catch (error) { next(error); }
  };
  candidateFiles = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const requestIds = req.query.requestIds;
      if (requestIds !== undefined && typeof requestIds !== 'string') throw new ValidationError('Invalid requestIds');
      const ids = z.array(z.uuid()).max(500).safeParse((requestIds ?? '').split(',').map((value) => value.trim()).filter(Boolean));
      if (!ids.success) throw new ValidationError('Invalid requestIds');
      if (!ids.data.length) return this.ok(res, {});
      return this.ok(res, await this.service.candidateFiles(ids.data, await getModuleAccess(req, 'onboarding')));
    } catch (error) { next(error); }
  };
}
export const onboardingReadController = new OnboardingReadController();
