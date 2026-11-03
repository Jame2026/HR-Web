import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from './base.controller.js';
import { candidateService, CandidateService } from '../services/candidate.service.js';
import { assertRecordAccess, getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ValidationError } from '../utils/http-error.js';

export class CandidateController extends BaseController {
  constructor(private service: CandidateService = candidateService) { super(); }

  updateResume = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const body = z.object({ resume_url: z.string().max(4000), resume_name: z.string().trim().min(1).max(500) }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate resume update');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.updateResume(id.data, body.data.resume_url, body.data.resume_name));
    } catch (error) { next(error); }
  };

  updateDocuments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const body = z.object({ documents: z.array(z.record(z.string(), z.unknown())).max(200) }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate documents');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.updateDocuments(id.data, body.data.documents as any));
    } catch (error) { next(error); }
  };

  updateStage = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const body = z.object({ stage: z.string().trim().min(1).max(80) }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate stage update');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.updateStage(id.data, body.data.stage, req.user?.email || req.user!.id, req.user?.role || 'Staff'));
    } catch (error) { next(error); }
  };

  getDocumentsForEmployee = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ candidateId: z.string().uuid().optional(), email: z.string().email().max(320).optional() })
        .refine((value) => Boolean(value.candidateId || value.email)).safeParse(req.query);
      if (!query.success) throw new ValidationError('Provide a candidate ID or email');
      const result = await this.service.findDocuments(query.data.candidateId, query.data.email);
      if (!result.found) return this.ok(res, []);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId: result.branchId }, { allowOwn: false });
      return this.ok(res, result.documents);
    } catch (error) { next(error); }
  };
}

export const candidateController = new CandidateController();
