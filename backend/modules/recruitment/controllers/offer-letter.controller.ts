import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { offerLetterService } from '../services/offer-letter.service.js';
import { ValidationError } from '../../../utils/http-error.js';
import { CreateOfferSchema, OfferDecisionSchema, OfferListSchema, UpdateOfferSchema } from '../validators/offer-letter.validator.js';

const idSchema = z.uuid();

export class OfferLetterController extends BaseController {
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = OfferListSchema.safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid offer filters', z.flattenError(query.error));
      return this.ok(res, await offerLetterService.list(req, query.data));
    } catch (error) { next(error); }
  };

  get = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid offer ID');
      return this.ok(res, await offerLetterService.get(req, id.data));
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = CreateOfferSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid salary proposal', z.flattenError(input.error));
      return this.created(res, await offerLetterService.create(req, input.data));
    } catch (error) { next(error); }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const input = UpdateOfferSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid offer update', input.success ? undefined : z.flattenError(input.error));
      return this.ok(res, await offerLetterService.update(req, id.data, input.data));
    } catch (error) { next(error); }
  };

  decide = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const input = OfferDecisionSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid offer decision', input.success ? undefined : z.flattenError(input.error));
      return this.ok(res, await offerLetterService.decide(req, id.data, input.data));
    } catch (error) { next(error); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid offer ID');
      return this.ok(res, await offerLetterService.softDelete(req, id.data));
    } catch (error) { next(error); }
  };

  restore = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid offer ID');
      return this.ok(res, await offerLetterService.restore(req, id.data));
    } catch (error) { next(error); }
  };
}

export const offerLetterController = new OfferLetterController();
