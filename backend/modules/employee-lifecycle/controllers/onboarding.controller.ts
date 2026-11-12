import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { cacheService } from '../../../services/cache.service.js';
import { buildInitialItems, candidateDocs, employeeFromCandidate, fillFromCandidate, type CandidateLike } from '../services/onboarding-start.service.js';
import { getOnboardingRequirements, saveOnboardingRequirements } from '../services/onboarding-requirements.service.js';

async function authorizeOnboardingRequest(req: Request, requestId: string) {
  if (!z.string().uuid().safeParse(requestId).success) throw new ValidationError('Invalid onboarding request ID');
  const request = await prisma.onboarding_requests.findFirst({
    where: { id: requestId, deleted_at: null },
    select: { id: true, employees: { select: { id: true, branch_id: true } } },
  });
  if (!request) throw new NotFoundError('Onboarding request not found');
  const access = await getModuleAccess(req, 'onboarding');
  if (!canAccessRecord(access, { employeeId: request.employees.id, branchId: request.employees.branch_id })) throw new ForbiddenError();
}

export async function getOnboardingRequirementsController(req: Request, res: Response, next: NextFunction) {
  try {
    await authorizeOnboardingRequest(req, (req.params.id as string));
    const docs = await getOnboardingRequirements((req.params.id as string));
    res.json({ success: true, data: { selectedNames: docs.map((doc) => doc.document_name) } });
  } catch (error) { next(error); }
}

const requirementsSchema = z.object({ selectedNames: z.array(z.string().trim().min(1).max(200)).max(100) }).strict();
export async function saveOnboardingRequirementsController(req: Request, res: Response, next: NextFunction) {
  try {
    await authorizeOnboardingRequest(req, (req.params.id as string));
    const body = requirementsSchema.safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid onboarding requirements', body.error.flatten());
    const result = await saveOnboardingRequirements((req.params.id as string), body.data.selectedNames, req.user?.email || req.user!.id);
    cacheService.invalidatePrefix('http:');
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
}

const startSchema = z.object({
  employeeId: z.string().uuid().optional(),
  candidateId: z.string().uuid().optional(),
  /** Candidate hires only: branch for the new employee (defaults to the job's branch). */
  branchId: z.string().uuid().optional(),
  defaultWorkLocationId: z.string().uuid().nullable().optional(),
  joinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  selectedDocNames: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  requestedBy: z.string().trim().max(200).optional(),
}).strict().refine((b) => Boolean(b.employeeId) !== Boolean(b.candidateId), 'Send exactly one of employeeId or candidateId');

/** 403 unless the caller holds `module` for `branchId` (own records do not count). */
async function assertBranchModule(req: Request, module: string, branchId: string | null) {
  const access = await getModuleAccess(req, module);
  if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError(`${module} access for this branch is required`);
}

const candidateSelect = {
  id: true, full_name: true, email: true, phone: true, candidate_code: true, location: true, education: true, work_experience: true,
  skills: true, languages: true, expected_salary: true, notice_period: true, resume_url: true, resume_name: true, documents: true,
} as const;

/**
 * Starts onboarding in one transaction: for an employee, or by hiring a candidate (creates or updates the
 * employee, marks the candidate hired). Needs 'onboarding' and 'employees' for the employee's branch, and
 * 'hire' for the candidate's job. Returns the existing open request if there is one.
 */
export const startOnboardingController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = startSchema.safeParse(req.body);
    if (!body.success) throw new ValidationError('Invalid onboarding start', body.error.flatten());
    const { employeeId, candidateId, branchId, joinDate, selectedDocNames } = body.data;
    const requestedBy = body.data.requestedBy || req.user?.email || req.user!.id;

    let cand: (CandidateLike & { job_posting_id: string | null; job_postings: { title: string; department: string | null; branch_id: string | null } | null }) | null = null;
    if (candidateId) {
      cand = await prisma.candidates.findFirst({
        where: { id: candidateId, deleted_at: null },
        select: { ...candidateSelect, job_posting_id: true, job_postings: { select: { title: true, department: true, branch_id: true } } },
      });
      if (!cand) throw new NotFoundError('Candidate not found');
      await assertBranchModule(req, 'hire', cand.job_postings?.branch_id ?? null);
    } else {
      const emp = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { branch_id: true } });
      if (!emp) throw new NotFoundError('Employee not found');
      await assertBranchModule(req, 'onboarding', emp.branch_id);
      await assertBranchModule(req, 'employees', emp.branch_id);
    }
    const targetBranch = cand ? (branchId || cand.job_postings?.branch_id || null) : null;
    if (cand) {
      await assertBranchModule(req, 'onboarding', targetBranch);
      await assertBranchModule(req, 'employees', targetBranch);
    }

    const result = await prisma.$transaction(async (tx) => {
      let empId = employeeId ?? null;
      if (cand) {
        const match = await tx.employees.findFirst({ where: { candidate_id: cand.id, deleted_at: null }, select: { id: true, branch_id: true } })
          ?? (cand.email ? await tx.employees.findFirst({ where: { email: { equals: cand.email, mode: 'insensitive' }, deleted_at: null }, select: { id: true, branch_id: true } }) : null);
        // A matched employee in another branch must be reachable too, or a candidate email could take over that record.
        if (match && match.branch_id !== targetBranch) await assertBranchModule(req, 'employees', match.branch_id);
        const data = employeeFromCandidate(cand, cand.job_postings, { branchId: targetBranch, joinDate: joinDate ? new Date(joinDate) : undefined, defaultWorkLocationId: body.data.defaultWorkLocationId });
        empId = match
          ? (await tx.employees.update({ where: { id: match.id }, data: data as Prisma.employeesUncheckedUpdateInput, select: { id: true } })).id
          : (await tx.employees.create({ data: data as Prisma.employeesUncheckedCreateInput, select: { id: true } })).id;
        await tx.candidates.update({ where: { id: cand.id }, data: { stage: 'hired' } });
        if (cand.job_posting_id) {
          await tx.candidate_applications.updateMany({ where: { candidate_id: cand.id, job_posting_id: cand.job_posting_id }, data: { stage: 'hired', outcome: 'hired' } });
        }
      }
      const id = empId!;
      // One start at a time per employee, so a double click cannot open two requests.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'onboarding:' + id}))`;

      const emp = await tx.employees.findUniqueOrThrow({
        where: { id },
        select: { id: true, email: true, candidate_id: true, candidate_code: true, location: true, education: true, work_experience: true, skills: true, languages: true, expected_salary: true, notice_period: true, resume_url: true, resume_name: true },
      });
      const linked = cand ?? await tx.candidates.findFirst({
        where: { deleted_at: null, ...(emp.candidate_id ? { id: emp.candidate_id } : emp.candidate_code ? { candidate_code: emp.candidate_code } : emp.email ? { email: { equals: emp.email, mode: 'insensitive' } } : { id: '00000000-0000-0000-0000-000000000000' }) },
        select: candidateSelect,
      });
      let resume = { url: emp.resume_url, name: emp.resume_name };
      if (linked && !cand) {
        const filled = fillFromCandidate(emp, linked);
        await tx.employees.update({ where: { id }, data: filled as Prisma.employeesUncheckedUpdateInput });
        resume = { url: filled.resume_url as string | null, name: filled.resume_name as string | null };
      }

      const existing = await tx.onboarding_requests.findFirst({ where: { employee_id: id, deleted_at: null }, orderBy: { created_at: 'desc' } });
      if (existing) return { request: existing, created: false, employeeId: id };

      const request = await tx.onboarding_requests.create({ data: { employee_id: id, stage: 'document', status: 'pending', day_count: 0, requested_by: requestedBy } });
      await tx.employees.update({ where: { id }, data: { status: 'onboarding' } });
      const items = buildInitialItems({
        requestId: request.id, employeeId: id, startedAt: request.created_at ?? new Date(), resume,
        candidateDocs: candidateDocs(linked?.documents), selectedDocNames,
      });
      if (items.documents.length) await tx.onboarding_documents.createMany({ data: items.documents });
      if (items.tasks.length) await tx.onboarding_checklist_tasks.createMany({ data: items.tasks });
      await tx.audit_logs.create({ data: {
        module: 'onboarding', action: 'created', entity_type: 'onboarding_request', entity_id: request.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
        description: cand ? `Hired candidate ${cand.full_name} and started onboarding` : 'Started onboarding',
      } });
      return { request, created: true, employeeId: id };
    });
    cacheService.invalidatePrefix('http:');
    res.status(result.created ? 201 : 200).json({ success: true, data: result });
  } catch (error) { next(error); }
};
