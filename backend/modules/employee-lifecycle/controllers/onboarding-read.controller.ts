import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { onboardingReadService, OnboardingReadService } from '../services/onboarding-read.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

export class OnboardingReadController extends BaseController {
  constructor(private service: OnboardingReadService = onboardingReadService) { super(); }
  activity = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid ID');
      const rows = await this.service.activity(id.data, await getModuleAccess(req, 'onboarding'));
      if (rows === null) throw new ForbiddenError();
      return this.ok(res, rows);
    } catch (error) { next(error); }
  };
  candidateFiles = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ids = z.array(z.string().uuid()).max(500).safeParse(String(req.query.requestIds || '').split(',').map((value) => value.trim()).filter(Boolean));
      if (!ids.success) throw new ValidationError('Invalid requestIds');
      if (!ids.data.length) return this.ok(res, {});
      return this.ok(res, await this.service.candidateFiles(ids.data, await getModuleAccess(req, 'onboarding')));
    } catch (error) { next(error); }
  };
}
export const onboardingReadController = new OnboardingReadController();
