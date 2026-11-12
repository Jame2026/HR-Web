import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { candidateService, CandidateService } from '../services/candidate.service.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

export class CandidateInterviewController extends BaseController {
  constructor(protected service: CandidateService = candidateService) { super(); }
  getCandidateInterviews = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      const access = await getModuleAccess(req, 'hire');
      const branchId = await this.service.getBranchId(id.data);
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.getCandidateInterviews(id.data));
    } catch (error) { next(error); }
  };

  resolveCandidateReference = async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Approval IDs are application-defined strings; offer and interview IDs are UUIDs.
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
      const id = z.string().uuid().safeParse(req.params.id);
      const body = z.object({ interviewId: z.string().uuid().optional(), interviewerId: z.string().uuid().nullable(), date: z.string().datetime(), score: z.number().min(0).max(5), feedback: z.string(), notes: z.string().max(4000), documents: z.array(z.record(z.string(), z.unknown())).max(200).optional(), evidence: z.record(z.string(), z.unknown()).optional() }).strict().refine((value) => Boolean(value.documents || value.evidence), 'Provide candidate documents or evaluation evidence').safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate evaluation');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      let authorizedByHiringRole = false;
      if (access.global || access.hasModule) {
        try {
          assertRecordAccess(access, { branchId }, { allowOwn: false });
          authorizedByHiringRole = true;
        } catch { /* An assigned panel interviewer may submit feedback outside the recruiter's branch role. */ }
      }
      const isInvitedInterviewer = body.data.interviewId
        ? await this.service.isAssignedInterviewPanelMember(id.data, body.data.interviewId, req.user?.employeeId)
        : false;
      if (!authorizedByHiringRole && !isInvitedInterviewer) throw new ForbiddenError('Hiring or assigned interviewer access is required');
      return this.ok(res, await this.service.recordEvaluation(id.data, { ...body.data, date: new Date(body.data.date) }));
    } catch (error) { next(error); }
  };

  createInterview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const body = z.object({ interviewer_id: z.string().uuid().nullable(), scheduled_at: z.string().datetime(), duration_minutes: z.number().int().min(1).max(1440), type: z.enum(['video', 'in-person', 'phone']), notes: z.string().nullable() }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid interview details');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.created(res, await this.service.createInterview(id.data, { ...body.data, scheduled_at: new Date(body.data.scheduled_at) }));
    } catch (error) { next(error); }
  };

  updateInterview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const body = z.object({ candidate_id: z.string().uuid(), interviewer_id: z.string().uuid().nullable(), scheduled_at: z.string().datetime(), duration_minutes: z.number().int().min(1).max(1440), type: z.enum(['video', 'in-person', 'phone']), notes: z.string().nullable() }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid interview details');
      const currentBranchId = await this.service.getInterviewBranchId(id.data);
      const targetBranchId = await this.service.getBranchId(body.data.candidate_id);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId: currentBranchId }, { allowOwn: false });
      assertRecordAccess(access, { branchId: targetBranchId }, { allowOwn: false });
      return this.ok(res, await this.service.updateInterview(id.data, { candidate_id: body.data.candidate_id, interviewer_id: body.data.interviewer_id, scheduled_at: new Date(body.data.scheduled_at), duration_minutes: body.data.duration_minutes, type: body.data.type, notes: body.data.notes }));
    } catch (error) { next(error); }
  };

  deleteInterview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid interview ID');
      const branchId = await this.service.getInterviewBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.deleteInterview(id.data));
    } catch (error) { next(error); }
  };

  saveInterviewFeedback = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const body = z.object({ score: z.number().min(0).max(5), feedback: z.string().nullable() }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid interview feedback');
      const branchId = await this.service.getInterviewBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      let authorizedByHiringRole = false;
      if (access.global || access.hasModule) {
        try {
          assertRecordAccess(access, { branchId }, { allowOwn: false });
          authorizedByHiringRole = true;
        } catch { /* Assigned panel interviewers may submit feedback outside the recruiter's branch role. */ }
      }
      if (!authorizedByHiringRole && !await this.service.isAssignedInterviewer(id.data, req.user?.employeeId)) {
        throw new ForbiddenError('Hiring or assigned interviewer access is required');
      }
      return this.ok(res, await this.service.saveInterviewFeedback(id.data, body.data.score, body.data.feedback));
    } catch (error) { next(error); }
  };

}
