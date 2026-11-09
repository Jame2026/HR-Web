import { Request, Response, NextFunction } from 'express';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { candidateRelations, candidateService, CandidateService } from '../services/candidate.service.js';
import { cacheService } from '../../../services/cache.service.js';
import { assertRecordAccess, getModuleAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { projectEmployee } from '../../employees/mappers/employee-projection.js';
import { candidateApplicationSchema, candidateAttachmentSchema, candidateProfileData, candidateProfilePatchSchema, candidateProfileSchema, candidateRatingSchema } from '../validators/candidate.validator.js';

type CandidateRow = Prisma.candidatesGetPayload<{ include: typeof candidateRelations }>;
function presentCandidate(row: CandidateRow) {
  const { employees_candidates_assigned_recruiter_idToemployees: recruiter, ...rest } = row;
  return {
    ...rest,
    date_of_birth: row.date_of_birth?.toISOString().slice(0, 10) ?? null,
    fdc_end_date: row.fdc_end_date?.toISOString().slice(0, 10) ?? null,
    start_date: row.start_date?.toISOString().slice(0, 10) ?? null,
    expected_salary: row.expected_salary == null ? null : Number(row.expected_salary),
    basic_salary: row.basic_salary == null ? null : Number(row.basic_salary),
    assigned_recruiter: recruiter ? projectEmployee(recruiter, false) : null,
  };
}

async function candidateScope(req: Request, allowDeleted = false): Promise<Prisma.candidatesWhereInput> {
  const access = await requireModuleAccess(req, 'hire');
  const query = z.object({ branchId: z.string().uuid().optional(), includeDeleted: z.enum(['true', 'false']).optional() }).strict().safeParse(req.query);
  if (!query.success) throw new ValidationError('Invalid candidate query', query.error.flatten());
  if (query.data.includeDeleted === 'true' && !allowDeleted) throw new ValidationError('includeDeleted is only available on the candidate list');
  if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
  const branchId = query.data.branchId || (access.global ? null : access.branchId);
  return { ...(query.data.includeDeleted === 'true' ? {} : { deleted_at: null }), ...(branchId ? { job_postings: { branch_id: branchId } } : {}) };
}

export class CandidateController extends BaseController {
  constructor(private service: CandidateService = candidateService) { super(); }
  createCandidate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = candidateProfileSchema.safeParse(req.body);
      const key = z.string().uuid().safeParse(req.get('Idempotency-Key'));
      if (!input.success) throw new ValidationError('Invalid candidate profile', input.error.flatten());
      if (!key.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
      const access = await requireModuleAccess(req, 'hire');
      const where = await candidateScope(req);
      const digest = createHash('sha256').update(`${req.user!.id}:candidate:${key.data.toLowerCase()}`).digest('hex');
      const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
      const requestHash = createHash('sha256').update(JSON.stringify(input.data)).digest('hex');
      const data = { ...candidateProfileData(input.data), full_name: input.data.full_name, email: input.data.email, job_posting_id: input.data.job_posting_id, stage: 'cv_received' } as Prisma.candidatesUncheckedCreateInput;
      const result = await this.service.createCandidate(data, { id, requestHash, actorId: req.user!.id, actorName: req.user?.email || req.user!.id, actorRole: req.user?.role || 'Staff', access, where });
      cacheService.invalidatePrefix('http:');
      return res.status(result.created ? 201 : 200).json({ success: true, data: presentCandidate(result.item) });
    } catch (error) { next(error); }
  };
  updateCandidateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const input = candidateProfilePatchSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate profile', input.success ? undefined : input.error.flatten());
      const where = { ...await candidateScope(req), id: id.data };
      const row = await this.service.updateCandidateProfile(id.data, where, candidateProfileData(input.data), { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      cacheService.invalidatePrefix('http:');
      return this.ok(res, presentCandidate(row));
    } catch (error) { next(error); }
  };
  updateCandidateRating = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const input = candidateRatingSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate rating');
      const row = await this.service.updateCandidateRating(id.data, { ...await candidateScope(req), id: id.data }, input.data.rating, { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      cacheService.invalidatePrefix('http:');
      return this.ok(res, presentCandidate(row));
    } catch (error) { next(error); }
  };
  createCandidateApplication = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const input = candidateApplicationSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate application');
      const where = await candidateScope(req);
      const access = await requireModuleAccess(req, 'hire');
      const result = await this.service.addCandidateApplication(id.data, where, input.data, access, { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      cacheService.invalidatePrefix('http:');
      return res.status(result.created ? 201 : 200).json({ success: true, data: result.row });
    } catch (error) { next(error); }
  };
  appendCandidateDocument = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const input = candidateAttachmentSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate document');
      const row = await this.service.appendCandidateDocument(id.data, await candidateScope(req), input.data, { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      cacheService.invalidatePrefix('http:');
      return this.created(res, presentCandidate(row));
    } catch (error) { next(error); }
  };
  deleteCandidate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      await this.service.deleteCandidate(id.data, await candidateScope(req), { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      cacheService.invalidatePrefix('http:');
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
  listCandidates = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = await this.service.listCandidates(await candidateScope(req, true));
      return this.ok(res, rows.map(presentCandidate));
    } catch (error) { next(error); }
  };
  getCandidate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      const row = await this.service.getCandidate(id.data, await candidateScope(req));
      if (!row) throw new NotFoundError('Candidate not found');
      return this.ok(res, presentCandidate(row));
    } catch (error) { next(error); }
  };
  listCandidateApplications = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      const where = await candidateScope(req);
      const access = await requireModuleAccess(req, 'hire');
      return this.ok(res, await this.service.listCandidateApplications(id.data, where, access.branchId));
    } catch (error) { next(error); }
  };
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
