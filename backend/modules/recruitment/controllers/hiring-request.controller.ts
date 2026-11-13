import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { hiringRequestService } from '../services/hiring-request.service.js';
import { ValidationError } from '../../../utils/http-error.js';
import { CreateHiringRequestSchema, HiringRequestAssignmentSchema, HiringRequestDecisionSchema, HiringRequestListSchema, UpdateHiringRequestSchema } from '../validators/hiring-request.validator.js';

const idSchema = z.uuid();

export class HiringRequestController extends BaseController {
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = HiringRequestListSchema.safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid hiring requisition filters', z.flattenError(query.error));
      return this.ok(res, await hiringRequestService.list(req, query.data.branchId));
    } catch (error) { next(error); }
  };

  get = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid hiring requisition ID');
      return this.ok(res, await hiringRequestService.get(req, id.data));
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = CreateHiringRequestSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid hiring requisition', z.flattenError(input.error));
      return this.created(res, await hiringRequestService.create(req, input.data));
    } catch (error) { next(error); }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const input = UpdateHiringRequestSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid hiring requisition update', input.success ? undefined : z.flattenError(input.error));
      return this.ok(res, await hiringRequestService.update(req, id.data, input.data));
    } catch (error) { next(error); }
  };

  assign = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const input = HiringRequestAssignmentSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid recruiter assignment', input.success ? undefined : z.flattenError(input.error));
      return this.ok(res, await hiringRequestService.assignRecruiter(req, id.data, input.data.employeeId));
    } catch (error) { next(error); }
  };

  decide = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const input = HiringRequestDecisionSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid hiring requisition decision', input.success ? undefined : z.flattenError(input.error));
      return this.ok(res, await hiringRequestService.decide(req, id.data, input.data.action, input.data.reason));
    } catch (error) { next(error); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid hiring requisition ID');
      return this.ok(res, await hiringRequestService.softDelete(req, id.data));
    } catch (error) { next(error); }
  };
}

export const hiringRequestController = new HiringRequestController();
