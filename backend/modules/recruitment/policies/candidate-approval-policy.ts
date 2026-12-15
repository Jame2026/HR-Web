import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ConflictError, ForbiddenError } from '../../../utils/http-error.js';
import type { hiringRole } from './recruitment-policy.js';

type Role = NonNullable<Awaited<ReturnType<typeof hiringRole>>>;
type Signature = Record<string, unknown>;

const STEPS = [
  { key: 'ceo', flags: ['candidate_approval_ceo_sign', 'hiring_requests_branch_approve'] },
  { key: 'hr_manager', flags: ['candidate_approval_hr_sign', 'hiring_requests_hr_review'] },
  { key: 'division_director', flags: ['candidate_approval_director_sign', 'hiring_requests_hr_admin_approve'] },
  { key: 'chairwoman', flags: ['candidate_approval_chairwoman_sign', 'hiring_requests_chairman_approve'] },
] as const;

const CONTENT_FIELDS = [
  'form_number', 'candidate_name', 'gender', 'position_applied', 'business_unit', 'department', 'hiring_manager',
  'current_salary', 'expectation_salary', 'current_benefit', 'notice_period', 'education_and_skill',
  'work_experience', 'strengths', 'improvement', 'overall_assessment', 'interview_panels',
] as const;

const DESCRIPTIVE_FIELDS = ['role_key', 'title', 'default_name', 'assigned_name'] as const;
const DECIDED = new Set(['approved', 'rejected']);

export type ApprovalInput = { id: string; status?: string; signatories?: unknown } & Partial<Record<typeof CONTENT_FIELDS[number], unknown>>;
export type ApprovalActor = { userId: string; name: string; role: string; global: boolean; roles: Role | null };

function asSignatures(value: unknown): Record<string, Signature> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, Signature> : {};
}

function descriptive(signature: Signature | undefined) {
  const out: Signature = {};
  for (const field of DESCRIPTIVE_FIELDS) if (signature && signature[field] !== undefined) out[field] = signature[field];
  return out;
}

function canSign(actor: ApprovalActor, flags: readonly string[]) {
  if (actor.global || actor.roles?.is_admin) return true;
  return Boolean(actor.roles && flags.some((flag) => (actor.roles as Record<string, unknown>)[flag] === true));
}

export async function saveCandidateApproval(candidateId: string, branchId: string | null, input: ApprovalInput, actor: ApprovalActor) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM public.candidates WHERE id = ${candidateId}::uuid FOR UPDATE`;
    const existing = await tx.candidate_approvals.findFirst({ where: { candidate_id: candidateId, deleted_at: null }, orderBy: { updated_at: 'desc' } });
    if (existing && existing.id !== input.id) throw new ConflictError('This candidate already has an approval form');
    if (!existing && await tx.candidate_approvals.findUnique({ where: { id: input.id }, select: { id: true } })) throw new ConflictError('This approval form ID is already in use');

    const stored = asSignatures(existing?.signatories);
    const incoming = asSignatures(input.signatories);
    const now = new Date();
    const signatories: Record<string, Signature> = {};
    const decisions: { key: string; status: string }[] = [];

    for (const [index, step] of STEPS.entries()) {
      const current = stored[step.key];
      const next = incoming[step.key];
      if (current && DECIDED.has(String(current.status))) {
        signatories[step.key] = current;
        continue;
      }
      const wanted = String(next?.status ?? 'pending');
      if (!DECIDED.has(wanted)) {
        signatories[step.key] = { ...current, ...descriptive(next), status: 'pending', checked_by: null, signed_at: null, signed_by_user_id: null };
        continue;
      }
      if (!canSign(actor, step.flags)) throw new ForbiddenError('You are not authorized to sign this approval step');
      if (STEPS.slice(0, index).some((prior) => stored[prior.key]?.status !== 'approved')) throw new ConflictError('Earlier approval steps must be signed first');
      if (Object.values(stored).some((signature) => signature?.signed_by_user_id === actor.userId)) throw new ForbiddenError('You already signed another step of this approval');
      decisions.push({ key: step.key, status: wanted });
      signatories[step.key] = {
        ...current, ...descriptive(next), status: wanted,
        comment: typeof next?.comment === 'string' ? next.comment.slice(0, 2000) : null,
        checked_by: actor.name, signed_at: now.toISOString(), signed_by_user_id: actor.userId,
      };
    }
    if (decisions.length > 1) throw new ForbiddenError('Sign one approval step at a time');

    const anyDecided = STEPS.some((step) => DECIDED.has(String(stored[step.key]?.status)));
    const content: Record<string, unknown> = {};
    for (const field of CONTENT_FIELDS) {
      const value = input[field] === undefined ? existing?.[field] : input[field];
      if (existing && anyDecided && JSON.stringify(value ?? null) !== JSON.stringify(existing[field] ?? null)) {
        throw new ConflictError('The approval form cannot be changed after a step has been signed');
      }
      content[field] = value ?? null;
    }

    const statuses = STEPS.map((step) => String(signatories[step.key]?.status));
    const allApproved = statuses.every((status) => status === 'approved');
    const anyRejected = statuses.includes('rejected');
    const status = allApproved ? 'approved' : anyRejected ? 'rejected' : input.status === 'draft' && !anyDecided && !decisions.length ? 'draft' : 'in_review';

    const data = {
      ...content,
      candidate_id: candidateId,
      branch_id: branchId,
      status,
      signatories: signatories as Prisma.InputJsonValue,
      interview_panels: (content.interview_panels ?? []) as Prisma.InputJsonValue,
      completed_at: allApproved ? existing?.completed_at ?? now : null,
      updated_at: now,
    } as Prisma.candidate_approvalsUncheckedCreateInput;
    const saved = await tx.candidate_approvals.upsert({ where: { id: input.id }, create: { ...data, id: input.id, created_at: now }, update: data });

    for (const decision of decisions) {
      await tx.audit_logs.create({ data: {
        module: 'hire', action: decision.status === 'approved' ? 'approved' : 'rejected', entity_type: 'candidate_approval', entity_id: candidateId,
        branch_id: branchId, actor_name: actor.name, actor_role: actor.role,
        description: `${decision.status === 'approved' ? 'Signed' : 'Rejected'} candidate approval step ${decision.key}`,
        metadata: { step: decision.key, actor_id: actor.userId, signed: true },
      } });
    }
    return saved;
  });
}
