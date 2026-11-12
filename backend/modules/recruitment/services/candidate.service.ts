import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { assertRecordAccess } from '../../../middleware/guards/module-access.middleware.js';
import type { ModuleAccess } from '../../../services/module-access-policy.js';

export const candidateRelations = {
  job_postings: { select: { id: true, title: true, department: true, branch_id: true, branches: { select: { id: true, name: true, manager_name: true } } } },
  employees_candidates_assigned_recruiter_idToemployees: { select: { id: true, first_name: true, last_name: true, email: true } },
} satisfies Prisma.candidatesInclude;

export class CandidateService {
  async listCandidates(where: Prisma.candidatesWhereInput) {
    return prisma.candidates.findMany({ where, include: candidateRelations, orderBy: [{ applied_at: 'desc' }, { id: 'asc' }] });
  }
  async getCandidate(id: string, where: Prisma.candidatesWhereInput) {
    return prisma.candidates.findFirst({ where: { ...where, id }, include: candidateRelations });
  }
  async listCandidateApplications(candidateId: string, candidateWhere: Prisma.candidatesWhereInput, branchId?: string | null) {
    const candidate = await prisma.candidates.findFirst({ where: { ...candidateWhere, id: candidateId }, select: { id: true } });
    if (!candidate) throw new NotFoundError('Candidate not found');
    return prisma.candidate_applications.findMany({
      where: { candidate_id: candidateId, ...(branchId ? { job_postings: { branch_id: branchId } } : {}) },
      include: { job_postings: { select: { id: true, title: true, department: true, location: true, branches: { select: { name: true } } } } },
      orderBy: { applied_at: 'desc' },
    });
  }
  async createCandidate(input: Prisma.candidatesUncheckedCreateInput, request: { id: string; requestHash: string; actorId: string; actorName: string; actorRole: string; access: ModuleAccess; where: Prisma.candidatesWhereInput }) {
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${request.id}, 0))`;
      const job = await tx.job_postings.findFirst({ where: { id: input.job_posting_id!, deleted_at: null }, select: { branch_id: true } });
      if (!job) throw new NotFoundError('Job posting not found');
      assertRecordAccess(request.access, { branchId: job.branch_id }, { allowOwn: false });
      const existing = await tx.candidates.findUnique({ where: { id: request.id }, select: { id: true } });
      const entry = await tx.audit_logs.findFirst({ where: { entity_type: 'candidate', entity_id: request.id, action: 'created' }, select: { metadata: true }, orderBy: { created_at: 'asc' } });
      if (!existing && entry) throw new ConflictError('The candidate registered with this key was removed; use a new registration request');
      if (existing) {
        const metadata = entry?.metadata;
        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || metadata.request_hash !== request.requestHash || metadata.actor_id !== request.actorId) {
          throw new ConflictError('This Idempotency-Key was already used for a different candidate request');
        }
        const item = await tx.candidates.findFirst({ where: { ...request.where, id: request.id }, include: candidateRelations });
        if (!item) throw new ConflictError('The previously created candidate is deleted or outside your current scope');
        return { item, created: false };
      }
      if (input.assigned_recruiter_id) {
        const recruiter = await tx.employees.findFirst({ where: { id: input.assigned_recruiter_id, deleted_at: null }, select: { id: true, branch_id: true } });
        if (!recruiter) throw new ValidationError('Recruiter not found');
        if (recruiter.branch_id !== job.branch_id) throw new ValidationError('Recruiter must belong to the job branch');
      }
      const item = await tx.candidates.create({ data: { ...input, id: request.id, stage: 'cv_received' }, include: candidateRelations });
      await tx.candidate_applications.create({ data: { candidate_id: request.id, job_posting_id: input.job_posting_id!, stage: 'cv_received', source: input.source, notes: input.notes, outcome: 'in_progress' } });
      await tx.audit_logs.create({ data: { module: 'hire', entity_type: 'candidate', entity_id: request.id, action: 'created', description: 'Created candidate and initial application', branch_id: job.branch_id, actor_name: request.actorName, actor_role: request.actorRole, metadata: { request_hash: request.requestHash, actor_id: request.actorId } } });
      return { item, created: true };
    }, { timeout: 10000 });
  }
  async updateCandidateProfile(id: string, where: Prisma.candidatesWhereInput, data: Prisma.candidatesUncheckedUpdateManyInput, actor: { name: string; role: string }) {
    return prisma.$transaction(async (tx) => {
      const item = await tx.candidates.findFirst({ where, include: candidateRelations });
      if (!item) throw new NotFoundError('Candidate not found');
      if (data.job_posting_id && data.job_posting_id !== item.job_posting_id) throw new ConflictError('Use the candidate application workflow to change jobs');
      if (data.assigned_recruiter_id && typeof data.assigned_recruiter_id === 'string') {
        const recruiter = await tx.employees.findFirst({ where: { id: data.assigned_recruiter_id, deleted_at: null }, select: { id: true, branch_id: true } });
        if (!recruiter) throw new ValidationError('Recruiter not found');
        if (recruiter.branch_id !== item.job_postings?.branch_id) throw new ValidationError('Recruiter must belong to the job branch');
      }
      const updated = await tx.candidates.updateMany({ where, data });
      if (!updated.count) throw new NotFoundError('Candidate not found');
      await tx.audit_logs.create({ data: { module: 'hire', entity_type: 'candidate', entity_id: id, action: 'updated', description: 'Updated candidate profile', branch_id: item.job_postings?.branch_id ?? null, actor_name: actor.name, actor_role: actor.role } });
      return tx.candidates.findUniqueOrThrow({ where: { id }, include: candidateRelations });
    });
  }
  async updateCandidateRating(id: string, where: Prisma.candidatesWhereInput, rating: number | null, actor: { name: string; role: string }) {
    return prisma.$transaction(async (tx) => {
      const result = await tx.candidates.updateMany({ where, data: { rating } });
      if (!result.count) throw new NotFoundError('Candidate not found');
      const item = await tx.candidates.findUniqueOrThrow({ where: { id }, include: candidateRelations });
      await tx.audit_logs.create({ data: { module: 'hire', entity_type: 'candidate', entity_id: id, action: 'updated', description: 'Updated candidate rating', branch_id: item.job_postings?.branch_id ?? null, actor_name: actor.name, actor_role: actor.role } });
      return item;
    });
  }
  async addCandidateApplication(id: string, where: Prisma.candidatesWhereInput, input: { job_posting_id: string; source?: string | null; notes?: string | null }, access: ModuleAccess, actor: { name: string; role: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.candidates WHERE id = ${id}::uuid FOR UPDATE`;
      const candidate = await tx.candidates.findFirst({ where: { ...where, id }, select: { id: true, stage: true, source: true } });
      if (!candidate) throw new NotFoundError('Candidate not found');
      const job = await tx.job_postings.findFirst({ where: { id: input.job_posting_id, deleted_at: null, status: 'active' }, select: { id: true, branch_id: true } });
      if (!job) throw new NotFoundError('Active job posting not found');
      assertRecordAccess(access, { branchId: job.branch_id }, { allowOwn: false });
      const existing = await tx.candidate_applications.findFirst({ where: { candidate_id: id, job_posting_id: job.id } });
      if (existing) return { row: existing, created: false };
      const row = await tx.candidate_applications.create({ data: { candidate_id: id, job_posting_id: job.id, stage: candidate.stage || 'cv_received', source: input.source || candidate.source || 'Direct', outcome: 'in_progress', notes: input.notes ?? null } });
      await tx.audit_logs.create({ data: { module: 'hire', entity_type: 'candidate', entity_id: row.id, action: 'created', description: 'Added candidate to a job application pipeline', branch_id: job.branch_id, actor_name: actor.name, actor_role: actor.role } });
      return { row, created: true };
    }, { timeout: 10000 });
  }
  async appendCandidateDocument(id: string, where: Prisma.candidatesWhereInput, document: { name: string; url: string; size: number; type: string }, actor: { name: string; role: string }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.candidates WHERE id = ${id}::uuid FOR UPDATE`;
      const item = await tx.candidates.findFirst({ where: { ...where, id }, include: candidateRelations });
      if (!item) throw new NotFoundError('Candidate not found');
      const entry = { ...document, uploaded_at: new Date().toISOString() };
      if (item.documents !== null && !Array.isArray(item.documents)) throw new ValidationError('Existing candidate documents must be repaired before appending');
      const existing = Array.isArray(item.documents) ? item.documents : [];
      const documents = existing.length ? existing : item.resume_url ? [{ name: item.resume_name || 'Resume', url: item.resume_url }] : [];
      if (documents.some((current) => current && typeof current === 'object' && !Array.isArray(current) && current.url === entry.url)) return item;
      if (documents.length >= 100) throw new ValidationError('A candidate may have at most 100 documents');
      const updated = await tx.candidates.update({ where: { id }, data: { documents: [...documents, entry] as Prisma.InputJsonValue, resume_url: entry.url, resume_name: entry.name }, include: candidateRelations });
      await tx.audit_logs.create({ data: { module: 'hire', entity_type: 'candidate', entity_id: id, action: 'updated', description: 'Attached candidate document', branch_id: item.job_postings?.branch_id ?? null, actor_name: actor.name, actor_role: actor.role } });
      return updated;
    });
  }
  async deleteCandidate(id: string, where: Prisma.candidatesWhereInput, actor: { name: string; role: string }) {
    return prisma.$transaction(async (tx) => {
      const result = await tx.candidates.updateMany({ where: { ...where, id }, data: { deleted_at: new Date(), deleted_by: actor.name } });
      if (!result.count) throw new NotFoundError('Candidate not found');
      const item = await tx.candidates.findUniqueOrThrow({ where: { id }, select: { job_postings: { select: { branch_id: true } } } });
      await tx.audit_logs.create({ data: { module: 'hire', entity_type: 'candidate', entity_id: id, action: 'deleted', description: 'Deleted candidate', branch_id: item.job_postings?.branch_id ?? null, actor_name: actor.name, actor_role: actor.role } });
    });
  }
  async searchCandidates(query: string, branchId?: string | null) {
    const term = query.trim().slice(0, 200);
    if (!term) return [];
    return prisma.candidates.findMany({
      where: {
        deleted_at: null,
        ...(branchId ? { job_postings: { branch_id: branchId } } : {}),
        OR: [
          { full_name: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
        ],
      },
      select: { id: true, full_name: true, email: true, stage: true, job_postings: { select: { title: true } } },
      orderBy: [{ applied_at: 'desc' }, { id: 'asc' }],
      take: 4,
    });
  }
  async getApproval(candidateId: string) { return prisma.candidate_approvals.findFirst({ where: { candidate_id: candidateId, deleted_at: null }, orderBy: { updated_at: 'desc' } }); }
  async getApprovalContext(jobId: string) {
    const [request, job] = await Promise.all([
      prisma.hiring_requests.findFirst({ where: { job_posting_id: jobId, deleted_at: null }, include: { branches: { select: { id: true, name: true, manager_name: true } } } }),
      prisma.job_postings.findUnique({ where: { id: jobId }, include: { branches: { select: { id: true, name: true, manager_name: true } } } }),
    ]);
    return { request, job };
  }
  async saveApproval(data: Prisma.candidate_approvalsUncheckedCreateInput) {
    const saved = await prisma.candidate_approvals.upsert({ where: { id: data.id }, create: data, update: { ...data, updated_at: new Date() } });
    return saved;
  }
  async getHiringModalData(branchId?: string | null) {
    const branchWhere = branchId ? { branch_id: branchId } : {};
    const [branches, workLocations, employees, assignments] = await Promise.all([
      prisma.branches.findMany({ where: { deleted_at: null, ...(branchId ? { id: branchId } : {}) }, select: { id: true, name: true, location: true }, orderBy: { name: 'asc' } }),
      prisma.work_locations.findMany({ where: { deleted_at: null, ...branchWhere }, select: { id: true, name: true, description: true, branch_id: true }, orderBy: { name: 'asc' } }),
      prisma.employees.findMany({ where: { deleted_at: null, ...branchWhere }, select: { id: true, first_name: true, last_name: true, email: true, phone: true, department: true, role: true, position: true, branch_id: true, bu_full_name: true, code_bu: true }, orderBy: { first_name: 'asc' } }),
      prisma.user_role_assignments.findMany({ where: { deleted_at: null, ...(branchId ? { app_roles: { branch_id: branchId } } : {}) }, select: { id: true, user_id: true, email: true, display_name: true, role_id: true, deleted_at: true, app_roles: { select: { id: true, name: true, is_admin: true, branch_id: true } } } }),
    ]);
    return { branches, workLocations, employees, assignments };
  }
  async recordEvaluation(candidateId: string, input: { interviewId?: string; interviewerId: string | null; date: Date; score: number; feedback: string; notes: string; documents?: unknown[]; evidence?: Record<string, unknown> }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.candidates WHERE id = ${candidateId}::uuid FOR UPDATE`;
      const candidate = await tx.candidates.findFirst({ where: { id: candidateId, deleted_at: null }, select: { id: true, documents: true } });
      if (!candidate) throw new Error('Candidate not found');
      let documents: Prisma.InputJsonValue[] = Array.isArray(candidate.documents) ? [...candidate.documents] as Prisma.InputJsonValue[] : [];
      if (input.documents) documents = input.documents as Prisma.InputJsonValue[];
      if (input.evidence) {
        const stageKey = input.evidence.stage_key;
        documents = documents.filter((item) => !item || typeof item !== 'object' || Array.isArray(item) || (item as Record<string, unknown>).stage_key !== stageKey);
        documents.push(input.evidence as Prisma.InputJsonObject);
      }
      const interview = input.interviewId
        ? await (async () => {
            const exists = await tx.interviews.findFirst({ where: { id: input.interviewId, candidate_id: candidateId, deleted_at: null }, select: { id: true } });
            if (!exists) throw new NotFoundError('Candidate interview not found');
            return tx.interviews.update({ where: { id: exists.id }, data: { score: input.score, feedback: input.feedback, status: 'completed' } });
          })()
        : await tx.interviews.create({ data: { candidate_id: candidateId, interviewer_id: input.interviewerId, scheduled_at: input.date, duration_minutes: 60, type: 'video', score: input.score, feedback: input.feedback, status: 'completed', notes: input.notes } });
      await tx.candidates.update({ where: { id: candidateId }, data: { documents } });
      return { interview, documents };
    });
  }

  async isAssignedInterviewPanelMember(candidateId: string, interviewId: string, employeeId?: string | null) {
    if (!employeeId) return false;
    const interview = await prisma.interviews.findFirst({
      where: { id: interviewId, candidate_id: candidateId, deleted_at: null },
      select: { interviewer_id: true, notes: true },
    });
    if (!interview) return false;
    if (interview.interviewer_id === employeeId) return true;
    const panelIds = interview.notes?.match(/\[PanelIds:\s*(.*?)\]/i)?.[1]
      .split(',').map((id) => id.trim()).filter(Boolean) || [];
    return panelIds.includes(employeeId);
  }
  async isAssignedInterviewer(interviewId: string, employeeId?: string | null) {
    if (!employeeId) return false;
    const interview = await prisma.interviews.findFirst({ where: { id: interviewId, deleted_at: null }, select: { candidate_id: true } });
    return interview ? this.isAssignedInterviewPanelMember(interview.candidate_id, interviewId, employeeId) : false;
  }

  async createInterview(candidateId: string, input: { interviewer_id: string | null; scheduled_at: Date; duration_minutes: number; type: string; notes: string | null }) {
    const interview = await prisma.interviews.create({ data: { candidate_id: candidateId, ...input, status: 'scheduled' } });
    const candidate = await prisma.candidates.findUnique({ where: { id: candidateId }, select: { full_name: true, assigned_recruiter_id: true, job_postings: { select: { title: true } } } });
    return { interview, candidate };
  }
  async updateInterview(interviewId: string, input: { candidate_id: string; interviewer_id: string | null; scheduled_at: Date; duration_minutes: number; type: string; notes: string | null }) {
    return prisma.interviews.update({ where: { id: interviewId }, data: input });
  }
  async saveInterviewFeedback(interviewId: string, score: number, feedback: string | null) {
    return prisma.interviews.update({ where: { id: interviewId }, data: { score, feedback, status: 'completed' }, include: { candidates: { select: { id: true, full_name: true, assigned_recruiter_id: true, job_postings: { select: { title: true } } } }, employees: { select: { first_name: true, last_name: true } } } });
  }
  async getInterviewBranchId(interviewId: string) {
    return (await prisma.interviews.findFirst({ where: { id: interviewId, deleted_at: null }, select: { candidates: { select: { job_postings: { select: { branch_id: true } } } } } }))?.candidates.job_postings?.branch_id ?? null;
  }
  async getCandidateInterviews(candidateId: string) {
    return prisma.interviews.findMany({
      where: { candidate_id: candidateId, deleted_at: null },
      include: { employees: { select: { id: true, first_name: true, last_name: true, avatar_url: true, role: true, department: true, branch_id: true } } },
      orderBy: [{ scheduled_at: 'desc' }, { id: 'asc' }],
    });
  }
  async resolveCandidateReference(referenceId: string): Promise<string | null> {
    const [offer, approval, interview] = await Promise.all([
      prisma.offer_letters.findFirst({ where: { id: referenceId, deleted_at: null }, select: { candidate_id: true } }),
      prisma.candidate_approvals.findFirst({ where: { id: referenceId, deleted_at: null }, select: { candidate_id: true } }),
      prisma.interviews.findFirst({ where: { id: referenceId, deleted_at: null }, select: { candidate_id: true } }),
    ]);
    return offer?.candidate_id ?? approval?.candidate_id ?? interview?.candidate_id ?? null;
  }
  async deleteInterview(interviewId: string) {
    return prisma.interviews.update({ where: { id: interviewId }, data: { deleted_at: new Date() } });
  }

  async getBranchId(id: string): Promise<string | null> {
    const row = await prisma.candidates.findFirst({ where: { id, deleted_at: null }, select: { job_postings: { select: { branch_id: true } } } });
    if (!row) throw new NotFoundError('Candidate not found');
    return row.job_postings?.branch_id ?? null;
  }

  async findDocuments(candidateId?: string, email?: string) {
    const row = await prisma.candidates.findFirst({
      where: { deleted_at: null, ...(candidateId ? { id: candidateId } : { email: { equals: email, mode: 'insensitive' } }) },
      select: { documents: true, job_postings: { select: { branch_id: true } } },
    });
    return { documents: Array.isArray(row?.documents) ? row.documents : [], branchId: row?.job_postings?.branch_id ?? null, found: Boolean(row) };
  }

  async updateResume(id: string, resumeUrl: string, resumeName: string) {
    const result = await prisma.candidates.updateMany({ where: { id, deleted_at: null }, data: { resume_url: resumeUrl, resume_name: resumeName } });
    if (!result.count) throw new NotFoundError('Candidate not found');
    return prisma.candidates.findUniqueOrThrow({ where: { id }, select: { id: true, resume_url: true, resume_name: true } });
  }

  async updateDocuments(id: string, documents: Prisma.InputJsonValue, resumeUrl?: string | null, resumeName?: string | null) {
    const result = await prisma.candidates.updateMany({
      where: { id, deleted_at: null },
      data: { documents, ...(resumeUrl !== undefined ? { resume_url: resumeUrl } : {}), ...(resumeName !== undefined ? { resume_name: resumeName } : {}) },
    });
    if (!result.count) throw new NotFoundError('Candidate not found');
    return prisma.candidates.findUniqueOrThrow({ where: { id }, select: { id: true, documents: true, resume_url: true, resume_name: true } });
  }

  async updateStage(id: string, stage: string, actorName: string, actorRole: string) {
    return prisma.$transaction(async (tx) => {
      const candidate = await tx.candidates.findFirst({ where: { id, deleted_at: null }, select: { id: true, job_postings: { select: { branch_id: true } } } });
      if (!candidate) throw new NotFoundError('Candidate not found');
      const updated = await tx.candidates.update({ where: { id }, data: { stage } });
      await tx.candidate_applications.updateMany({ where: { candidate_id: id, outcome: 'in_progress' }, data: { stage } });
      await tx.audit_logs.create({ data: {
        module: 'hire', action: 'updated', entity_type: 'candidate', entity_id: id,
        actor_name: actorName, actor_role: actorRole, branch_id: candidate.job_postings?.branch_id ?? null,
        description: `Changed candidate stage to ${stage}`,
      } });
      return updated;
    });
  }
}

export const candidateService = new CandidateService();
