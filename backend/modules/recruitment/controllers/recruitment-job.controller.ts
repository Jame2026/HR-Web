import { Request, Response, NextFunction } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { assertRecordAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { recruitmentJobService, RecruitmentJobService } from '../services/recruitment-job.service.js';
import { ValidationError } from '../../../utils/http-error.js';
import { actorDisplayName } from '../../../services/actor-name.js';

const uuid = z.uuid();
const statusSchema = z.object({ status: z.enum(['active', 'closed']) }).strict();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Use a valid YYYY-MM-DD date').nullable().optional();
const jobFieldsSchema = z.object({
  title: z.string().trim().min(1).max(500), department: z.string().trim().max(500).nullable().optional(),
  branch_id: uuid.nullable().optional(), description: z.string().max(20000).nullable().optional(), location: z.string().trim().max(500).nullable().optional(),
  salary_min: z.number().min(0).max(9999999999.99).nullable().optional(), salary_max: z.number().min(0).max(9999999999.99).nullable().optional(),
  type: z.string().trim().max(100).nullable().optional(), closing_date: dateOnly,
}).strict();
const jobSchema = jobFieldsSchema.refine((value) => value.salary_min == null || value.salary_max == null || value.salary_min <= value.salary_max, { message: 'Minimum salary cannot exceed maximum salary', path: ['salary_max'] });
const jobPatchSchema = jobFieldsSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a job field to update')
  .refine((value) => value.salary_min == null || value.salary_max == null || value.salary_min <= value.salary_max, { message: 'Minimum salary cannot exceed maximum salary', path: ['salary_max'] });

export class RecruitmentJobController extends BaseController {
  constructor(private readonly service: RecruitmentJobService = recruitmentJobService) { super(); }
  private async actor(req: Request) { return { id: req.user!.id, name: await actorDisplayName(req), role: req.user?.role || 'Staff' }; }
  private async access(req: Request) { return requireModuleAccess(req, 'hire'); }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: uuid.optional(), status: z.enum(['active', 'closed']).optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid job query', z.flattenError(query.error));
      const access = await this.access(req);
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = query.data.branchId || (access.global ? null : access.branchId);
      return this.ok(res, await this.service.list(branchId, query.data.status));
    } catch (error) { next(error); }
  };
  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = jobSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid job posting', z.flattenError(parsed.error));
      const key = uuid.safeParse(req.get('Idempotency-Key'));
      if (!key.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
      const access = await this.access(req);
      const digest = createHash('sha256').update(`${req.user!.id}:job:${key.data.toLowerCase()}`).digest('hex');
      const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
      const requestHash = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
      const result = await this.service.create(parsed.data, id, requestHash, await this.actor(req), access);
      return res.status(result.created ? 201 : 200).json({ success: true, data: result });
    } catch (error) { next(error); }
  };
  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id), parsed = jobPatchSchema.safeParse(req.body);
      if (!id.success) throw new ValidationError('Invalid job posting ID');
      if (!parsed.success) throw new ValidationError('Invalid job posting update', z.flattenError(parsed.error));
      await this.service.update(id.data, parsed.data, await this.access(req), await this.actor(req));
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
  setStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id), parsed = statusSchema.safeParse(req.body);
      if (!id.success) throw new ValidationError('Invalid job posting ID');
      if (!parsed.success) throw new ValidationError('Invalid job status', z.flattenError(parsed.error));
      await this.service.setStatus(id.data, parsed.data.status, await this.access(req), await this.actor(req));
      return this.ok(res, { id: id.data, status: parsed.data.status });
    } catch (error) { next(error); }
  };
  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid job posting ID');
      await this.service.delete(id.data, await this.access(req), await this.actor(req));
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
}
export const recruitmentJobController = new RecruitmentJobController();
