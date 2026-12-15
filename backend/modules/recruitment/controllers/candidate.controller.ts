import { Request, Response, NextFunction } from 'express';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { CandidateInterviewController } from './candidate-interview.controller.js';
import { candidateRelations } from '../services/candidate.service.js';
import { cacheService } from '../../../services/cache.service.js';
import { actorDisplayName } from '../../../services/actor-name.js';
import { assertRecordAccess, getModuleAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { projectEmployee } from '../../employees/mappers/employee-projection.js';
import { assertStorageUrl } from '../../documents-storage/services/storage-url-policy.js';
import { assertCandidateStage, canSeeCandidatePay, hiringRole, mergeCandidateDocuments, payrollAccess, redactCandidate, stripHiddenCandidateWrites } from '../policies/recruitment-policy.js';
import { saveCandidateApproval } from '../policies/candidate-approval-policy.js';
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

async function presentAll(req: Request, rows: CandidateRow[]) {
  const payroll = await payrollAccess(req);
  return rows.map((row) => redactCandidate(payroll, presentCandidate(row), row.job_postings?.branch_id));
}

async function presentOne(req: Request, row: CandidateRow) {
  const [item] = await presentAll(req, [row]);
  return item;
}

async function actorOf(req: Request) {
  return { name: await actorDisplayName(req), role: req.user?.role || 'Staff' };
}

const approvalSchema = z.object({
  id: z.string().trim().min(1).max(200), candidate_id: z.uuid(), form_number: z.string().max(200), branch_id: z.uuid().nullable().optional(),
  status: z.string().max(50), candidate_name: z.string().max(500), gender: z.string().max(100).nullable().optional(),
  position_applied: z.string().max(500), business_unit: z.string().max(500).nullable().optional(), department: z.string().max(500).nullable().optional(),
  hiring_manager: z.string().max(500).nullable().optional(), current_salary: z.string().max(200).nullable().optional(),
  expectation_salary: z.string().max(200).nullable().optional(), current_benefit: z.string().max(5000).nullable().optional(),
  notice_period: z.string().max(500).nullable().optional(), education_and_skill: z.string().max(20000).nullable().optional(),
  work_experience: z.string().max(20000).nullable().optional(), strengths: z.string().max(20000).nullable().optional(),
  improvement: z.string().max(20000).nullable().optional(), overall_assessment: z.string().max(20000).nullable().optional(),
  interview_panels: z.array(z.record(z.string(), z.unknown())).max(50).optional(), signatories: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
  created_at: z.string().optional(), updated_at: z.string().optional(), completed_at: z.string().nullable().optional(),
}).strict();

async function candidateScope(req: Request, allowDeleted = false): Promise<Prisma.candidatesWhereInput> {
  const access = await requireModuleAccess(req, 'hire');
  const query = z.object({ branchId: z.uuid().optional(), includeDeleted: z.enum(['true', 'false']).optional() }).strict().safeParse(req.query);
  if (!query.success) throw new ValidationError('Invalid candidate query', z.flattenError(query.error));
  if (query.data.includeDeleted === 'true' && !allowDeleted) throw new ValidationError('includeDeleted is only available on the candidate list');
  if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
  const branchId = query.data.branchId || (access.global ? null : access.branchId);
  return { ...(query.data.includeDeleted === 'true' ? {} : { deleted_at: null }), ...(branchId ? { job_postings: { branch_id: branchId } } : {}) };
}

export class CandidateController extends CandidateInterviewController {
  private async scopedCandidate(req: Request, id: string) {
    const branchId = await this.service.getBranchId(id);
    const access = await getModuleAccess(req, 'hire');
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    const current = await this.service.getCandidateFiles(id);
    return { branchId, current };
  }

  createCandidate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = candidateProfileSchema.safeParse(req.body);
      const key = z.uuid().safeParse(req.get('Idempotency-Key'));
      if (!input.success) throw new ValidationError('Invalid candidate profile', z.flattenError(input.error));
      if (!key.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
      const access = await requireModuleAccess(req, 'hire');
      const where = await candidateScope(req);
      assertStorageUrl(req, 'resume_url', input.data.resume_url);
      const jobBranch = await this.service.getJobBranchId(input.data.job_posting_id);
      const canSeePay = canSeeCandidatePay(await payrollAccess(req), jobBranch);
      const documents = input.data.documents ? mergeCandidateDocuments(req, [], input.data.documents) : undefined;
      const digest = createHash('sha256').update(`${req.user!.id}:candidate:${key.data.toLowerCase()}`).digest('hex');
      const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
      const requestHash = createHash('sha256').update(JSON.stringify(input.data)).digest('hex');
      const profile = stripHiddenCandidateWrites({ ...candidateProfileData(input.data), ...(documents ? { documents } : {}) }, canSeePay, true);
      const data = { ...profile, full_name: input.data.full_name, email: input.data.email, job_posting_id: input.data.job_posting_id, stage: 'cv_received' } as Prisma.candidatesUncheckedCreateInput;
      const actor = await actorOf(req);
      const result = await this.service.createCandidate(data, { id, requestHash, actorId: req.user!.id, actorName: actor.name, actorRole: actor.role, access, where });
      cacheService.invalidatePrefix('http:');
      return res.status(result.created ? 201 : 200).json({ success: true, data: await presentOne(req, result.item) });
    } catch (error) { next(error); }
  };
  updateCandidateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const input = candidateProfilePatchSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate profile', input.success ? undefined : z.flattenError(input.error));
      const where = { ...await candidateScope(req), id: id.data };
      const current = await this.service.getCandidate(id.data, where);
      if (!current) throw new NotFoundError('Candidate not found');
      assertStorageUrl(req, 'resume_url', input.data.resume_url, current.resume_url);
      const documents = input.data.documents ? mergeCandidateDocuments(req, current.documents, input.data.documents) : undefined;
      const canSeePay = canSeeCandidatePay(await payrollAccess(req), current.job_postings?.branch_id);
      const data = stripHiddenCandidateWrites({ ...candidateProfileData(input.data), ...(documents ? { documents } : {}) }, canSeePay, false);
      const row = await this.service.updateCandidateProfile(id.data, where, data, await actorOf(req));
      cacheService.invalidatePrefix('http:');
      return this.ok(res, await presentOne(req, row));
    } catch (error) { next(error); }
  };
  updateCandidateRating = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const input = candidateRatingSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate rating');
      const row = await this.service.updateCandidateRating(id.data, { ...await candidateScope(req), id: id.data }, input.data.rating, await actorOf(req));
      cacheService.invalidatePrefix('http:');
      return this.ok(res, await presentOne(req, row));
    } catch (error) { next(error); }
  };
  createCandidateApplication = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const input = candidateApplicationSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate application');
      const where = await candidateScope(req);
      const access = await requireModuleAccess(req, 'hire');
      const result = await this.service.addCandidateApplication(id.data, where, input.data, access, await actorOf(req));
      cacheService.invalidatePrefix('http:');
      return res.status(result.created ? 201 : 200).json({ success: true, data: result.row });
    } catch (error) { next(error); }
  };
  appendCandidateDocument = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const input = candidateAttachmentSchema.safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid candidate document');
      assertStorageUrl(req, 'url', input.data.url);
      const row = await this.service.appendCandidateDocument(id.data, await candidateScope(req), input.data, await actorOf(req));
      cacheService.invalidatePrefix('http:');
      return this.created(res, await presentOne(req, row));
    } catch (error) { next(error); }
  };
  deleteCandidate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      await this.service.deleteCandidate(id.data, await candidateScope(req), await actorOf(req));
      cacheService.invalidatePrefix('http:');
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
  listCandidates = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = await this.service.listCandidates(await candidateScope(req, true));
      return this.ok(res, await presentAll(req, rows));
    } catch (error) { next(error); }
  };
  getCandidate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      const row = await this.service.getCandidate(id.data, await candidateScope(req));
      if (!row) throw new NotFoundError('Candidate not found');
      return this.ok(res, await presentOne(req, row));
    } catch (error) { next(error); }
  };
  listCandidateApplications = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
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
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid candidate ID');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      return this.ok(res, await this.service.getApproval(id.data));
    } catch (error) { next(error); }
  };
  getApprovalContext = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.jobId);
      if (!id.success) throw new ValidationError('Invalid job ID');
      const access = await getModuleAccess(req, 'hire');
      const row = await this.service.getApprovalContext(id.data);
      if (!row.job) throw new NotFoundError('Job posting not found');
      assertRecordAccess(access, { branchId: row.job.branch_id ?? null }, { allowOwn: false });
      return this.ok(res, row);
    } catch (error) { next(error); }
  };
  saveApproval = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const p = approvalSchema.safeParse(req.body);
      if (!id.success || !p.success || id.data !== p.data.candidate_id) throw new ValidationError('Invalid candidate approval');
      const branchId = await this.service.getBranchId(id.data);
      const access = await getModuleAccess(req, 'hire');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      const actor = await actorOf(req);
      const saved = await saveCandidateApproval(id.data, branchId, p.data, { userId: req.user!.id, name: actor.name, role: actor.role, global: access.global, roles: await hiringRole(req) });
      return this.ok(res, saved);
    } catch (error) { next(error); }
  };

  getHiringModalData = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid hiring modal scope');
      const access = await getModuleAccess(req, 'hire');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Hiring access is required');
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = access.global ? query.data.branchId : access.branchId;
      return this.ok(res, await this.service.getHiringModalData(branchId));
    } catch (error) { next(error); }
  };

  updateResume = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({ resume_url: z.string().max(4000), resume_name: z.string().trim().min(1).max(500) }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate resume update');
      const { current } = await this.scopedCandidate(req, id.data);
      assertStorageUrl(req, 'resume_url', body.data.resume_url, current.resume_url);
      return this.ok(res, await this.service.updateResume(id.data, body.data.resume_url, body.data.resume_name, await actorOf(req)));
    } catch (error) { next(error); }
  };

  updateDocuments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({
        documents: z.array(z.record(z.string(), z.unknown())).max(200),
        resume_url: z.string().max(4000).nullable().optional(),
        resume_name: z.string().trim().max(500).nullable().optional(),
      }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate documents');
      const { current } = await this.scopedCandidate(req, id.data);
      assertStorageUrl(req, 'resume_url', body.data.resume_url, current.resume_url);
      const documents = mergeCandidateDocuments(req, current.documents, body.data.documents);
      return this.ok(res, await this.service.updateDocuments(id.data, documents, body.data.resume_url, body.data.resume_name, await actorOf(req)));
    } catch (error) { next(error); }
  };

  updateStage = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({ stage: z.string().trim().min(1).max(80) }).strict().safeParse(req.body);
      if (!id.success || !body.success) throw new ValidationError('Invalid candidate stage update');
      await this.scopedCandidate(req, id.data);
      await assertCandidateStage(id.data, body.data.stage);
      const actor = await actorOf(req);
      return this.ok(res, await this.service.updateStage(id.data, body.data.stage, actor.name, actor.role));
    } catch (error) { next(error); }
  };

  getDocumentsForEmployee = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ candidateId: z.uuid().optional(), email: z.email().max(320).optional() })
        .refine((value) => Boolean(value.candidateId || value.email)).safeParse(req.query);
      if (!query.success) throw new ValidationError('Provide a candidate ID or email');
      const access = await getModuleAccess(req, 'hire');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Hiring access is required');
      const result = await this.service.findDocuments(query.data.candidateId, query.data.email, access.global ? null : access.branchId);
      return this.ok(res, result.documents);
    } catch (error) { next(error); }
  };
}

export const candidateController = new CandidateController();
