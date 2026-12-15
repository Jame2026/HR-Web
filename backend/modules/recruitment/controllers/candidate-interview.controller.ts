import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { candidateService, CandidateService } from '../services/candidate.service.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { actorDisplayName } from '../../../services/actor-name.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { assertEvidence, mergeCandidateDocuments } from '../policies/recruitment-policy.js';

export class CandidateInterviewController extends BaseController {
  constructor(protected service: CandidateService = candidateService) { super(); }

  protected async interviewActor(req: Request) {
    return { name: await actorDisplayName(req), role: req.user?.role || 'Staff' };
  }

  private async hiringAllowed(req: Request, branchId: string | null) {
    const access = await getModuleAccess(req, 'hire');
    return (access.global || access.hasModule) && canAccessRecord(access, { branchId }, { allowOwn: false });
  }

  getCandidateInterviews = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      const access = await getModuleAccess(req, 'hire');
      const branchId = await this.service.getBranchId(id.data);
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.getCandidateInterviews(id.data));
    } catch (error) { next(error); }
  };

  resolveCandidateReference = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().trim().min(1).max(200).safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid recruitment record ID');
      const access = await getModuleAccess(req, 'hire');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Hiring access is required');
      const candidateId = await this.service.resolveCandidateReference(id.data);
      if (!candidateId) return this.ok(res, null);
      const branchId = await this.service.getBranchId(candidateId);
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, { candidateId });
    } catch (error) { next(error); }
  };

  recordEvaluation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({ interviewId: z.uuid().optional(), interviewerId: z.uuid().nullable(), date: z.iso.datetime(), score: z.number().min(0).max(5), feedback: z.string().max(20000), notes: z.string().max(4000), documents: z.array(z.record(z.string(), z.unknown())).max(200).optional(), evidence: z.record(z.string(), z.unknown()).optional() }).strict().refine((value) => Boolean(value.documents || value.evidence), 'Provide candidate documents or evaluation evidence').safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate evaluation');
      const branchId = await this.service.getBranchId(id.data);
      const authorizedByHiringRole = await this.hiringAllowed(req, branchId);
      if (!authorizedByHiringRole) {
        const interview = body.data.interviewId ? await this.service.getInterviewForPanel(id.data, body.data.interviewId, req.user?.employeeId) : null;
        if (!interview) throw new ForbiddenError('Hiring or assigned interviewer access is required');
        if (body.data.documents) throw new ForbiddenError('Interviewers may only add their own evaluation evidence');
        if (interview.status === 'completed') throw new ConflictError('This interview evaluation is already completed');
      }
      if (body.data.interviewerId && !await this.service.isActiveEmployee(body.data.interviewerId)) throw new ValidationError('Interviewer must be an active employee');
      const current = await this.service.getCandidateFiles(id.data);
      if (body.data.evidence) assertEvidence(req, body.data.evidence, current.documents);
      const documents = body.data.documents ? mergeCandidateDocuments(req, current.documents, body.data.documents) as unknown[] : undefined;
      return this.ok(res, await this.service.recordEvaluation(id.data, { ...body.data, documents, date: new Date(body.data.date) }, await this.interviewActor(req)));
    } catch (error) { next(error); }
  };

  createInterview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({ interviewer_id: z.uuid().nullable(), scheduled_at: z.iso.datetime(), duration_minutes: z.number().int().min(1).max(1440), type: z.enum(['video', 'in-person', 'phone']), notes: z.string().max(10000).nullable() }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid interview details');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      if (body.data.interviewer_id && !await this.service.isActiveEmployee(body.data.interviewer_id)) throw new ValidationError('Interviewer must be an active employee');
      return this.created(res, await this.service.createInterview(id.data, { ...body.data, scheduled_at: new Date(body.data.scheduled_at) }, await this.interviewActor(req)));
    } catch (error) { next(error); }
  };

  updateInterview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({ candidate_id: z.uuid(), interviewer_id: z.uuid().nullable(), scheduled_at: z.iso.datetime(), duration_minutes: z.number().int().min(1).max(1440), type: z.enum(['video', 'in-person', 'phone']), notes: z.string().max(10000).nullable() }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid interview details');
      const currentBranchId = await this.service.getInterviewBranchId(id.data);
      const targetBranchId = await this.service.getBranchId(body.data.candidate_id);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId: currentBranchId }, { allowOwn: false });
      assertRecordAccess(access, { branchId: targetBranchId }, { allowOwn: false });
      if (body.data.interviewer_id && !await this.service.isActiveEmployee(body.data.interviewer_id)) throw new ValidationError('Interviewer must be an active employee');
      return this.ok(res, await this.service.updateInterview(id.data, { candidate_id: body.data.candidate_id, interviewer_id: body.data.interviewer_id, scheduled_at: new Date(body.data.scheduled_at), duration_minutes: body.data.duration_minutes, type: body.data.type, notes: body.data.notes }, await this.interviewActor(req)));
    } catch (error) { next(error); }
  };

  deleteInterview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid interview ID');
      const branchId = await this.service.getInterviewBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.deleteInterview(id.data, await this.interviewActor(req)));
    } catch (error) { next(error); }
  };

  saveInterviewFeedback = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({ score: z.number().min(0).max(5), feedback: z.string().max(20000).nullable() }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid interview feedback');
      const branchId = await this.service.getInterviewBranchId(id.data);
      if (!await this.hiringAllowed(req, branchId)) {
        const interview = await this.service.getAssignedInterview(id.data, req.user?.employeeId);
        if (!interview) throw new ForbiddenError('Hiring or assigned interviewer access is required');
        if (interview.status === 'completed') throw new ConflictError('This interview feedback is already completed');
      }
      return this.ok(res, await this.service.saveInterviewFeedback(id.data, body.data.score, body.data.feedback, await this.interviewActor(req)));
    } catch (error) { next(error); }
  };
}
