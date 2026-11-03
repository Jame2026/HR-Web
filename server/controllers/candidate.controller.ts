import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from './base.controller.js';
import { candidateService, CandidateService } from '../services/candidate.service.js';
import { assertRecordAccess, getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

export class CandidateController extends BaseController {
  constructor(private service: CandidateService = candidateService) { super(); }
  searchCandidates = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ q: z.string().trim().min(1).max(200) }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Provide a candidate search query');
      const access = await getModuleAccess(req, 'hire');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Hiring access is required');
      return this.ok(res, await this.service.searchCandidates(query.data.q, access.global ? null : access.branchId));
    } catch (error) { next(error); }
  };
  getApproval = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.getApproval(id.data));
    } catch (error) { next(error); }
  };
  getApprovalContext = async (req: Request, res: Response, next: NextFunction) => { try { const id=z.string().uuid().safeParse(req.params.jobId); if(!id.success) throw new ValidationError('Invalid job ID'); const access=await getModuleAccess(req,'hire'); const row=await this.service.getApprovalContext(id.data); assertRecordAccess(access,{branchId:row.job?.branch_id ?? null},{allowOwn:false}); return this.ok(res,row); } catch(error){next(error);} };
  saveApproval = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const p = z.object({ id: z.string().min(1), candidate_id: z.string().uuid(), form_number: z.string(), branch_id: z.string().uuid().nullable().optional(), status: z.string(), candidate_name: z.string(), gender: z.string().nullable().optional(), position_applied: z.string(), business_unit: z.string().nullable().optional(), department: z.string().nullable().optional(), hiring_manager: z.string().nullable().optional(), current_salary: z.string().nullable().optional(), expectation_salary: z.string().nullable().optional(), current_benefit: z.string().nullable().optional(), notice_period: z.string().nullable().optional(), education_and_skill: z.string().nullable().optional(), work_experience: z.string().nullable().optional(), strengths: z.string().nullable().optional(), improvement: z.string().nullable().optional(), overall_assessment: z.string().nullable().optional(), interview_panels: z.unknown().optional(), signatories: z.unknown().optional(), created_at: z.string().optional(), updated_at: z.string().optional(), completed_at: z.string().nullable().optional() }).strict().safeParse(req.body);
      if (!id.success || !p.success || id.data !== p.data.candidate_id) throw new ValidationError('Invalid candidate approval');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.saveApproval(p.data as any));
    } catch (error) { next(error); }
  };

  getHiringModalData = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.string().uuid().optional() }).safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid hiring modal scope');
      const access = await getModuleAccess(req, 'hire');
      if (!access.global && !access.hasModule) throw new ValidationError('Hiring access is required');
      const branchId = access.global ? query.data.branchId : access.branchId;
      return this.ok(res, await this.service.getHiringModalData(branchId));
    } catch (error) { next(error); }
  };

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
      const body = z.object({
        documents: z.array(z.record(z.string(), z.unknown())).max(200),
        resume_url: z.string().max(4000).nullable().optional(),
        resume_name: z.string().trim().max(500).nullable().optional(),
      }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate documents');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.updateDocuments(id.data, body.data.documents as any, body.data.resume_url, body.data.resume_name));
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
