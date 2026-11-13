import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { employmentContractService } from '../services/employment-contract.service.js';
import { ValidationError } from '../../../utils/http-error.js';
import { AdvanceContractSchema, ContractListSchema, CreateContractSchema, UpdateContractSchema } from '../validators/employment-contract.validator.js';

const idSchema = z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/);

export class EmploymentContractController extends BaseController {
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = ContractListSchema.safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid contract filters', z.flattenError(query.error));
      return this.ok(res, await employmentContractService.list(req, query.data.candidateId));
    } catch (error) { next(error); }
  };

  get = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid contract ID');
      return this.ok(res, await employmentContractService.get(req, id.data));
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = CreateContractSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid employment contract', z.flattenError(input.error));
      return this.created(res, await employmentContractService.create(req, input.data));
    } catch (error) { next(error); }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const input = UpdateContractSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid contract update', input.success ? undefined : z.flattenError(input.error));
      return this.ok(res, await employmentContractService.update(req, id.data, input.data));
    } catch (error) { next(error); }
  };

  advance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      const input = AdvanceContractSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid contract stage transition', input.success ? undefined : z.flattenError(input.error));
      return this.ok(res, await employmentContractService.advance(req, id.data, input.data));
    } catch (error) { next(error); }
  };
}

export const employmentContractController = new EmploymentContractController();
