import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { actorDisplayName } from '../../../services/actor-name.js';
import { assertStorageUrl } from '../../documents-storage/services/storage-url-policy.js';
import type { z } from 'zod';
import { isAwaitingOfferApproval } from './offer-approval.js';
import { restartOfferFlow, startOfferFlow } from './offer-flow.js';
import { decideRecruitmentFlow, findRecruitmentFlow, lockRecruitmentFlow, withFlowAccess } from './recruitment-flow.js';
import type { CreateOfferSchema, OfferDecisionSchema, UpdateOfferSchema } from '../validators/offer-letter.validator.js';

type CreateOffer = z.infer<typeof CreateOfferSchema>;
type UpdateOffer = z.infer<typeof UpdateOfferSchema>;
type Decision = z.infer<typeof OfferDecisionSchema>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGNED_STATUSES = ['pending_hr_manager', 'pending_hr_director', 'pending_chairwoman'];
const PAY_FIELDS = ['base_salary', 'probation_salary', 'probation_months', 'allowances', 'target_start_date'] as const;
const FINAL_STATUSES = ['approved', 'issued', 'accepted'];

function resetSignatories(value: unknown) {
  const sigs = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, Record<string, unknown>> : {};
  return Object.fromEntries(Object.entries(sigs).map(([key, sig]) => [key, { ...sig, name: null, status: 'pending', comment: null, signed_at: null, user_id: null }]));
}

function buildOfferDocument(offer: Prisma.offer_lettersGetPayload<{}>, input: Decision, actorName: string, now: Date) {
  let stageKey = 'rejected';
  let name = `Offer Decline Record - ${offer.offer_number}`;
  let notes = `Decline reason: ${input.rejectionReason || 'None specified'}`;
  if (input.action === 'issue') {
    stageKey = 'offer';
    name = `Official Offer Letter - ${offer.offer_number}`;
    notes = `Issued by ${actorName}. Valid until ${input.expiryDate || 'seven days from issue'}`;
  } else if (input.action === 'accept') {
    stageKey = 'accepted';
    name = `Signed Offer Acceptance - ${offer.offer_number}`;
    notes = `Candidate accepted offer. Confirmed start: ${offer.target_start_date.toISOString().slice(0, 10)}`;
  }
  const url = input.action === 'issue' ? `#offer-letter-${offer.offer_number}` : input.signedDoc?.url || `#offer-decision-${offer.offer_number}`;
  const document = { name, url, size: input.signedDoc?.size ?? 0, type: input.signedDoc?.type || 'application/pdf', uploaded_at: now.toISOString(), stage_key: stageKey, notes };
  return { stageKey, document };
}

async function updateCandidateOfferDocuments(tx: Prisma.TransactionClient, offer: Prisma.offer_lettersGetPayload<{}>, input: Decision, actorName: string, now: Date) {
  const candidate = await tx.candidates.findFirst({ where: { id: offer.candidate_id, deleted_at: null }, select: { id: true, documents: true } });
  if (!candidate) throw new NotFoundError('Candidate not found');
  const docs = Array.isArray(candidate.documents) ? candidate.documents as Array<Record<string, any>> : [];
  const { stageKey, document } = buildOfferDocument(offer, input, actorName, now);
  const preserved = docs.filter((doc) => doc.stage_key !== stageKey && !String(doc.name || '').includes(offer.offer_number));
  await tx.candidates.update({ where: { id: candidate.id }, data: { stage: stageKey, documents: [...preserved, document] } });
}

function prepareCandidateDecision(input: Decision, offer: Prisma.offer_lettersGetPayload<{}>, actorName: string, now: Date, update: Record<string, unknown>) {
  if (input.action === 'issue') {
    if (offer.status !== 'approved') throw new ConflictError('Only an approved offer can be issued');
    Object.assign(update, { issued_by: actorName, issued_at: now, expiry_date: input.expiryDate ? new Date(`${input.expiryDate}T00:00:00.000Z`) : new Date(now.getTime() + 7 * 86400000) });
    return 'issued';
  }
  if (offer.status !== 'issued') throw new ConflictError('Only an issued offer can receive a candidate decision');
  Object.assign(update, { decision_at: now, decision_notes: input.notes ?? null, rejection_reason: input.action === 'reject' ? input.rejectionReason : null });
  return input.action === 'accept' ? 'accepted' : 'rejected';
}

export class OfferLetterService {
  private async scopedOffer(req: Request, id: string, includeDeleted = false) {
    if (!uuid.test(id)) throw new ValidationError('Invalid offer ID');
    const access = await getModuleAccess(req, 'hire');
    const offer = await prisma.offer_letters.findFirst({
      where: { id, ...(includeDeleted ? {} : { deleted_at: null }) },
      include: { candidates: { select: { id: true, job_postings: { select: { branch_id: true } } } } },
    });
    if (!offer) throw new NotFoundError('Offer letter not found');
    const branchId = offer.branch_id ?? offer.candidates.job_postings?.branch_id ?? null;
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    return { offer, branchId, access };
  }

  async list(req: Request, filter: { candidateId?: string; offerNumber?: string }) {
    const access = await requireModuleAccess(req, 'hire');
    const where = {
      deleted_at: null,
      ...(filter.candidateId ? { candidate_id: filter.candidateId } : {}),
      ...(filter.offerNumber ? { offer_number: filter.offerNumber } : {}),
      ...(!access.global && access.branchId ? { OR: [{ branch_id: access.branchId }, { branch_id: null, candidates: { job_postings: { branch_id: access.branchId } } }] } : {}),
    };
    const rows = await prisma.offer_letters.findMany({ where, orderBy: { created_at: 'desc' }, take: 1000 });
    return withFlowAccess('offer_letter', req, rows.map((row) => serializeModelRow('offer_letters', row)));
  }

  async get(req: Request, id: string) {
    const { offer } = await this.scopedOffer(req, id);
    const [row] = await withFlowAccess('offer_letter', req, [serializeModelRow('offer_letters', offer)]);
    return row;
  }

  async create(req: Request, input: CreateOffer) {
    const access = await requireModuleAccess(req, 'hire');
    const candidate = await prisma.candidates.findFirst({
      where: { id: input.candidate_id, deleted_at: null },
      include: { job_postings: { select: { id: true, title: true, department: true, branch_id: true, branches: { select: { name: true } } } } },
    });
    if (!candidate) throw new NotFoundError('Candidate not found');
    const hiringRequest = input.hiring_request_id
      ? await prisma.hiring_requests.findFirst({ where: { id: input.hiring_request_id, deleted_at: null }, select: { id: true, branch_id: true, title: true, department: true, business_unit: true, division: true, jd_reporting_line: true, job_posting_id: true, status: true, salary_min: true, salary_max: true } })
      : null;
    if (input.hiring_request_id && !hiringRequest) throw new NotFoundError('Hiring requisition not found');
    if (hiringRequest && hiringRequest.status !== 'approved') throw new ConflictError('The hiring requisition must be fully approved before an offer is proposed');
    if (hiringRequest?.salary_min != null && input.base_salary < Number(hiringRequest.salary_min)) throw new ValidationError('Base salary is below the approved requisition range');
    if (hiringRequest?.salary_max != null && input.base_salary > Number(hiringRequest.salary_max)) throw new ValidationError('Base salary is above the approved requisition range');
    const job = input.job_posting_id
      ? await prisma.job_postings.findFirst({ where: { id: input.job_posting_id, deleted_at: null }, select: { id: true, title: true, department: true, branch_id: true, branches: { select: { name: true } } } })
      : candidate.job_postings;
    if (input.job_posting_id && !job) throw new NotFoundError('Job posting not found');
    const branchId = hiringRequest?.branch_id ?? job?.branch_id ?? null;
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    if (hiringRequest?.branch_id && job?.branch_id && hiringRequest.branch_id !== job.branch_id) throw new ValidationError('Job posting and hiring requisition belong to different branches');

    const actorName = await actorDisplayName(req);
    const prefix = `OFF-${new Date().getFullYear()}-`;
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${prefix}, 0))`;
      const last = await tx.offer_letters.findFirst({ where: { offer_number: { startsWith: prefix } }, orderBy: { offer_number: 'desc' }, select: { offer_number: true } });
      const previous = Number(last?.offer_number.split('-').at(-1) || 0);
      const offer_number = `${prefix}${String(previous + 1).padStart(4, '0')}`;
      const signatories = {
        bu_ceo: { role_key: 'bu_ceo', title: `CEO (${hiringRequest?.business_unit || job?.branches?.name || 'Business Unit'})`, name: null, status: 'pending', comment: null, signed_at: null },
        hr_manager: { role_key: 'hr_manager', title: 'HR Manager (HR Division)', name: null, status: 'pending', comment: null, signed_at: null },
        hr_director: { role_key: 'hr_director', title: 'HR Admin Director (HR Division)', name: null, status: 'pending', comment: null, signed_at: null },
        chairwoman: { role_key: 'chairwoman', title: 'Chairwoman (Supreme Authorization)', name: null, status: 'pending', comment: null, signed_at: null },
      };
      const created = await tx.offer_letters.create({ data: {
        offer_number, candidate_id: candidate.id, candidate_name: candidate.full_name, candidate_email: candidate.email,
        candidate_phone: candidate.phone, candidate_address: candidate.location,
        hiring_request_id: hiringRequest?.id ?? null, job_posting_id: job?.id ?? hiringRequest?.job_posting_id ?? null,
        job_title: hiringRequest?.title ?? job?.title ?? candidate.position ?? 'Specialist',
        department: hiringRequest?.department ?? job?.department ?? candidate.department ?? 'Operations',
        division: hiringRequest?.division ?? candidate.division, business_unit: hiringRequest?.business_unit ?? job?.branches?.name ?? null,
        branch_id: branchId, reporting_to: hiringRequest?.jd_reporting_line ?? null,
        employment_type: input.employment_type ?? 'Full-time', working_days: input.working_days ?? 'Monday to Saturday Half',
        working_time: input.working_time ?? '8:00 am – 5:00 pm', base_salary: input.base_salary,
        probation_salary: input.probation_salary ?? null, probation_months: input.probation_months ?? 3,
        target_start_date: new Date(`${input.target_start_date}T00:00:00.000Z`), allowances: (input.allowances ?? []) as Prisma.InputJsonValue,
        benefits_summary: input.benefits_summary ?? null, special_terms: input.special_terms ?? null,
        status: 'pending_bu_ceo', proposed_by_id: req.user?.employeeId ?? null, proposed_by_name: actorName,
        proposed_at: new Date(), proposal_notes: input.proposal_notes ?? null, signatories,
      } });
      await startOfferFlow(tx, req, created);
      await tx.audit_logs.create({ data: { module: 'hire', action: 'created', entity_type: 'offer_letter', entity_id: created.id, branch_id: branchId, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: `Created salary proposal ${offer_number} for ${candidate.full_name}`, metadata: { actor_id: req.user!.id } } });
      return serializeModelRow('offer_letters', created);
    });
  }

  async update(req: Request, id: string, input: UpdateOffer) {
    const { offer, branchId } = await this.scopedOffer(req, id);
    const access = await requireModuleAccess(req, 'hire');
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    if (!['salary_proposal', 'pending_bu_ceo', 'pending_hr_manager', 'pending_hr_director', 'pending_chairwoman', 'draft_letter', 'hr_review', 'management_approval'].includes(offer.status)) {
      throw new ConflictError('This offer can no longer be edited');
    }
    const { salary_approval_notes: _salaryNotes, hr_review_notes: _hrNotes, management_approval_notes: _managementNotes, ...fields } = input;
    const current: Record<string, unknown> = { ...offer, base_salary: Number(offer.base_salary), probation_salary: offer.probation_salary == null ? null : Number(offer.probation_salary), target_start_date: offer.target_start_date.toISOString().slice(0, 10) };
    const payChanged = PAY_FIELDS.some((field) => fields[field] !== undefined && JSON.stringify(fields[field]) !== JSON.stringify(current[field] ?? null));
    const actorName = await actorDisplayName(req);
    await prisma.$transaction(async (tx) => {
      const flow = await lockRecruitmentFlow(tx, 'offer_letter', id);
      const reset = payChanged && (flow ? flow.decided : SIGNED_STATUSES.includes(offer.status));
      const data = {
        ...fields,
        ...(fields.target_start_date ? { target_start_date: new Date(`${fields.target_start_date}T00:00:00.000Z`) } : {}),
        ...(reset ? {
          status: 'pending_bu_ceo', signatories: resetSignatories(offer.signatories),
          salary_approved_by: null, salary_approved_at: null, salary_approval_notes: null,
          hr_reviewed_by: null, hr_reviewed_at: null, hr_review_notes: null,
          management_approved_by: null, management_approved_at: null, management_approval_notes: null,
        } : {}),
        updated_at: new Date(),
      } as unknown as Prisma.offer_lettersUpdateManyMutationInput;
      const changed = await tx.offer_letters.updateMany({ where: { id, status: offer.status, deleted_at: null }, data });
      if (changed.count !== 1) throw new ConflictError('The offer changed; reload and try again');
      if (flow && reset) await restartOfferFlow(tx, flow.id, branchId);
      await tx.audit_logs.create({ data: { module: 'hire', action: 'updated', entity_type: 'offer_letter', entity_id: id, branch_id: branchId, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: reset ? `Changed pay terms of offer ${offer.offer_number}; approvals restarted` : `Updated offer ${offer.offer_number}` } });
    });
    return this.get(req, id);
  }

  private async actorRole(req: Request) {
    return prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { is_admin: true, candidate_approval_ceo_sign: true, candidate_approval_hr_sign: true, candidate_approval_director_sign: true, candidate_approval_chairwoman_sign: true, hiring_requests_branch_approve: true, hiring_requests_hr_review: true, hiring_requests_hr_admin_approve: true, hiring_requests_chairman_approve: true } } },
      orderBy: { updated_at: 'desc' },
    }).then((assignment) => assignment?.app_roles);
  }

  private async prepareApproval({ req, input, offer, access, roles, now, actorName, sigs, update }: {
    req: Request;
    input: Decision;
    offer: Prisma.offer_lettersGetPayload<{}>;
    access: Awaited<ReturnType<typeof getModuleAccess>>;
    roles: NonNullable<Awaited<ReturnType<OfferLetterService['actorRole']>>>;
    now: Date;
    actorName: string;
    sigs: Record<string, any>;
    update: Record<string, unknown>;
  }) {
    const updatedSignatories = { ...sigs };
    const step = {
      salary_proposal: { key: 'bu_ceo', next: 'pending_hr_manager', ok: roles.candidate_approval_ceo_sign || roles.hiring_requests_branch_approve },
      pending_bu_ceo: { key: 'bu_ceo', next: 'pending_hr_manager', ok: roles.candidate_approval_ceo_sign || roles.hiring_requests_branch_approve },
      pending_hr_manager: { key: 'hr_manager', next: 'pending_hr_director', ok: roles.candidate_approval_hr_sign || roles.hiring_requests_hr_review },
      pending_hr_director: { key: 'hr_director', next: 'pending_chairwoman', ok: roles.candidate_approval_director_sign || roles.hiring_requests_hr_admin_approve },
      pending_chairwoman: { key: 'chairwoman', next: 'approved', ok: roles.candidate_approval_chairwoman_sign || roles.hiring_requests_chairman_approve },
    }[offer.status];
    if (!step) throw new ConflictError('This offer is not awaiting approval');
    const permission = access.global || roles.is_admin || step.ok;
    if (!permission) throw new ForbiddenError('You are not authorized to approve this offer stage');
    if (offer.proposed_by_id && offer.proposed_by_id === req.user?.employeeId) throw new ForbiddenError('You cannot approve an offer you proposed');
    if (Object.values(sigs).some((sig) => sig?.user_id === req.user!.id)) throw new ForbiddenError('You already signed another stage of this offer');
    const nextStatus = step.next;
    updatedSignatories[step.key] = { ...sigs[step.key], name: actorName, status: 'approved', comment: input.notes ?? null, signed_at: now.toISOString(), user_id: req.user!.id };
    update.signatories = updatedSignatories;
    if (offer.status === 'salary_proposal' || offer.status === 'pending_bu_ceo') Object.assign(update, { salary_approved_by: actorName, salary_approved_at: now, salary_approval_notes: input.notes ?? null });
    if (offer.status === 'pending_hr_manager') Object.assign(update, { hr_reviewed_by: actorName, hr_reviewed_at: now, hr_review_notes: input.notes ?? null });
    if (offer.status === 'pending_chairwoman') Object.assign(update, { management_approved_by: actorName, management_approved_at: now, management_approval_notes: input.notes ?? null });

    return { nextStatus, actorName };
  }

  private async prepareDecision(req: Request, input: Decision, offer: Prisma.offer_lettersGetPayload<{}>, access: Awaited<ReturnType<typeof getModuleAccess>>, roles: NonNullable<Awaited<ReturnType<OfferLetterService['actorRole']>>>) {
    let nextStatus: string;
    let actorName = await actorDisplayName(req);
    const now = new Date();
    const sigs = offer.signatories && typeof offer.signatories === 'object' && !Array.isArray(offer.signatories) ? offer.signatories as Record<string, any> : {};
    const update: Record<string, unknown> = { updated_at: now };

    if (input.action === 'approve') {
      ({ nextStatus, actorName } = await this.prepareApproval({ req, input, offer, access, roles, now, actorName, sigs, update }));
    } else {
      const permission = access.global || roles.is_admin || access.hasModule;
      if (!permission) throw new ForbiddenError('Recruitment access is required');
      nextStatus = prepareCandidateDecision(input, offer, actorName, now, update);
    }
    update.status = nextStatus;
    return { update, nextStatus, actorName, now };
  }

  async decide(req: Request, id: string, input: Decision) {
    const { offer, branchId, access } = await this.scopedOffer(req, id);
    assertStorageUrl(req, 'signedDoc.url', input.signedDoc?.url);
    // While awaiting approval, an offer in a flow is decided by the flow's reviewers only.
    const inApproval = input.action === 'approve' || (input.action === 'reject' && isAwaitingOfferApproval(offer.status));
    if (inApproval && await findRecruitmentFlow('offer_letter', id)) {
      const remark = input.action === 'reject' ? input.rejectionReason : input.notes;
      await decideRecruitmentFlow('offer_letter', req, id, input.action as 'approve' | 'reject', remark?.trim() || '', await actorDisplayName(req));
      return this.get(req, id);
    }
    const roles = await this.actorRole(req);
    if (!roles) throw new ForbiddenError('A recruitment role is required');
    const { update, nextStatus, actorName, now } = await this.prepareDecision(req, input, offer, access, roles);
    const auditAction = { approve: 'approved', issue: 'processed', accept: 'approved', reject: 'rejected' }[input.action];

    return prisma.$transaction(async (tx) => {
      const changed = await tx.offer_letters.updateMany({ where: { id, status: offer.status, deleted_at: null }, data: update as never });
      if (changed.count !== 1) throw new ConflictError('Another user changed this offer; reload and try again');
      if (['issue', 'accept', 'reject'].includes(input.action)) {
        await updateCandidateOfferDocuments(tx, offer, input, actorName, now);
      }
      const updated = await tx.offer_letters.findUniqueOrThrow({ where: { id } });
      await tx.audit_logs.create({ data: { module: 'hire', action: auditAction, entity_type: 'offer_letter', entity_id: id, branch_id: branchId, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: `${input.action} offer ${offer.offer_number}`, metadata: { actor_id: req.user!.id, workflow_action: input.action, from_status: offer.status, to_status: nextStatus, notes: input.notes ?? null } } });
      return serializeModelRow('offer_letters', updated);
    });
  }

  async softDelete(req: Request, id: string) {
    const { offer, branchId } = await this.scopedOffer(req, id);
    await requireModuleAccess(req, 'hire');
    if (FINAL_STATUSES.includes(offer.status)) throw new ConflictError('An approved, issued or accepted offer cannot be deleted');
    const actorName = await actorDisplayName(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.offer_letters.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: actorName } });
      if (result.count !== 1) throw new ConflictError('Offer letter was already deleted');
      await tx.audit_logs.create({ data: { module: 'hire', action: 'deleted', entity_type: 'offer_letter', entity_id: id, branch_id: branchId, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: `Soft-deleted offer ${offer.offer_number}` } });
    });
    return { id, deleted: true };
  }

  async restore(req: Request, id: string) {
    const { offer, branchId } = await this.scopedOffer(req, id, true);
    const access = await requireModuleAccess(req, 'hire');
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    if (!offer.deleted_at) throw new ConflictError('Offer letter is already active');
    const actorName = await actorDisplayName(req);
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.offer_letters.update({ where: { id }, data: { deleted_at: null, deleted_by: null, updated_at: new Date() } });
      await tx.audit_logs.create({ data: { module: 'hire', action: 'updated', entity_type: 'offer_letter', entity_id: id, branch_id: branchId, actor_name: actorName, actor_role: req.user?.role || 'Staff', description: `Restored offer ${offer.offer_number}` } });
      return row;
    });
    return serializeModelRow('offer_letters', updated);
  }
}

export const offerLetterService = new OfferLetterService();
