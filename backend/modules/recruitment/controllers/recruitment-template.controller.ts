import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { recruitmentTemplateService, RecruitmentTemplateService } from '../services/recruitment-template.service.js';
import { ForbiddenError, UnauthorizedError, ValidationError } from '../../../utils/http-error.js';

const idSchema = z.uuid();
const templateSchema = z.object({
  title: z.string().trim().min(1).max(200), department: z.string().trim().min(1).max(200).default('General'),
  business_unit: z.string().trim().max(200).nullable().optional(), job_summary: z.string().max(20000).default(''),
  responsibilities: z.string().max(20000).default(''), requirements: z.string().max(20000).default(''), qualifications: z.string().max(20000).default(''),
  reporting_line: z.string().trim().max(500).nullable().optional(),
}).strict();

export class RecruitmentTemplateController extends BaseController {
  constructor(private readonly service: RecruitmentTemplateService = recruitmentTemplateService) { super(); }
  private async actor(req: Request) {
    if (!req.user?.id) throw new UnauthorizedError();
    return this.service.actor({ userId: req.user.id, email: req.user.email, employeeId: req.user.employeeId });
  }
  list = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await this.service.list()); } catch (error) { next(error); }
  };
  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = templateSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid job description template', z.flattenError(input.error));
      const { name } = await this.actor(req);
      return this.created(res, await this.service.create({ ...input.data, created_by_name: name, version: 1 }));
    } catch (error) { next(error); }
  };
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id), input = templateSchema.safeParse(req.body);
      if (!id.success) throw new ValidationError('Invalid job description template ID');
      if (!input.success) throw new ValidationError('Invalid job description template', z.flattenError(input.error));
      if (!(await this.actor(req)).canManage) throw new ForbiddenError('Recruitment access is required to edit templates');
      return this.ok(res, await this.service.update(id.data, input.data));
    } catch (error) { next(error); }
  };
  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid job description template ID');
      if (!(await this.actor(req)).canManage) throw new ForbiddenError('Recruitment access is required to delete templates');
      await this.service.delete(id.data);
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
}
export const recruitmentTemplateController = new RecruitmentTemplateController();
