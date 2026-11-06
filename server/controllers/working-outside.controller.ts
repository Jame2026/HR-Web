import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { WorkingOutsideService, workingOutsideService } from '../services/working-outside.service.js';
import type { ListOutsideQuery, CreateOutsideDTO, CheckInDTO, CheckOutDTO } from '../validators/working-outside.validator.js';

export class WorkingOutsideController extends BaseController {
  constructor(private service: WorkingOutsideService = workingOutsideService) {
    super();
  }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.list(req, req.query as ListOutsideQuery);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.create(req, req.body as CreateOutsideDTO);
      return this.created(res, data);
    } catch (e) { next(e); }
  };

  checkIn = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.checkIn(req, req.body as CheckInDTO);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  checkOut = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.checkOut(req, req.body as CheckOutDTO);
      return this.ok(res, data);
    } catch (e) { next(e); }
  };

  delete = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await this.service.delete(req, (req.params.id as string));
      return this.ok(res, data);
    } catch (e) { next(e); }
  };
}

export const workingOutsideController = new WorkingOutsideController();
