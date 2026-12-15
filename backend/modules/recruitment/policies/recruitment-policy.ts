import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord, type ModuleAccess } from '../../../services/module-access-policy.js';
import { assertStorageUrl } from '../../documents-storage/services/storage-url-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../utils/http-error.js';

export const CANDIDATE_STAGES = [
  'applied', 'cv_received', 'screening', 'shortlisted',
  'hr_interview', 'hiring_manager_interview', 'final_interview', 'selected',
  'candidate_approval', 'salary_negotiation', 'offer',
  'accepted', 'documents', 'contract', 'hired', 'rejected', 'withdrawn',
] as const;

const OFFER_STAGE_REQUIREMENTS: Record<string, string[]> = {
  offer: ['issued', 'accepted'],
  accepted: ['accepted'],
  documents: ['accepted'],
  contract: ['accepted'],
  hired: ['accepted'],
};

const PROTECTED_DOCUMENT_STAGES = new Set(['offer', 'accepted', 'rejected']);
const HIDDEN_CANDIDATE_FIELDS = ['basic_salary', 'tax_method', 'bank_account_number', 'nssf_number', 'national_id_number'] as const;
const PAY_CANDIDATE_FIELDS = ['basic_salary', 'tax_method'] as const;

export async function hiringRole(req: Request) {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: {
      is_admin: true, branch_id: true, allowed_modules: true,
      candidate_approval_ceo_sign: true, candidate_approval_hr_sign: true, candidate_approval_director_sign: true, candidate_approval_chairwoman_sign: true,
      hiring_requests_branch_approve: true, hiring_requests_hr_review: true, hiring_requests_hr_admin_approve: true, hiring_requests_chairman_approve: true,
    } } },
    orderBy: { updated_at: 'desc' },
  });
  return assignment?.app_roles ?? null;
}

export async function assertCandidateStage(candidateId: string, stage: string) {
  if (!(CANDIDATE_STAGES as readonly string[]).includes(stage)) throw new ValidationError('Unknown candidate stage');
  const required = OFFER_STAGE_REQUIREMENTS[stage];
  if (!required) return;
  const offer = await prisma.offer_letters.findFirst({ where: { candidate_id: candidateId, deleted_at: null, status: { in: required } }, select: { id: true } });
  if (!offer) throw new ConflictError(`The ${stage} stage is set by the offer workflow`);
}

function documentUrl(document: unknown): string | null {
  if (!document || typeof document !== 'object' || Array.isArray(document)) return null;
  const url = (document as Record<string, unknown>).url;
  return typeof url === 'string' ? url : null;
}

function documentStage(document: unknown): string | null {
  if (!document || typeof document !== 'object' || Array.isArray(document)) return null;
  const stage = (document as Record<string, unknown>).stage_key;
  return typeof stage === 'string' ? stage : null;
}

export function assertDocumentLink(req: Request, field: string, document: unknown, knownUrls: Set<string>) {
  const url = documentUrl(document);
  if (!url || url.startsWith('#') || knownUrls.has(url)) return;
  assertStorageUrl(req, field, url);
}

export function mergeCandidateDocuments(req: Request, current: unknown, next: unknown[]): Prisma.InputJsonValue[] {
  const existing = Array.isArray(current) ? current : [];
  const knownUrls = new Set(existing.map(documentUrl).filter((url): url is string => Boolean(url)));
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const kept = next.filter((document) => {
    const stage = documentStage(document);
    if (stage && PROTECTED_DOCUMENT_STAGES.has(stage)) return existing.some((item) => same(item, document));
    assertDocumentLink(req, 'documents', document, knownUrls);
    return true;
  });
  const protectedExisting = existing.filter((item) => {
    const stage = documentStage(item);
    return stage && PROTECTED_DOCUMENT_STAGES.has(stage) && !kept.some((document) => same(document, item));
  });
  return [...kept, ...protectedExisting] as Prisma.InputJsonValue[];
}

export function assertEvidence(req: Request, evidence: Record<string, unknown>, current: unknown) {
  const stage = typeof evidence.stage_key === 'string' ? evidence.stage_key : null;
  if (stage && PROTECTED_DOCUMENT_STAGES.has(stage)) throw new ForbiddenError('Offer records are written by the offer workflow');
  const existing = Array.isArray(current) ? current : [];
  const knownUrls = new Set(existing.map(documentUrl).filter((url): url is string => Boolean(url)));
  assertDocumentLink(req, 'evidence', evidence, knownUrls);
  if (Array.isArray(evidence.documents)) for (const document of evidence.documents) assertDocumentLink(req, 'evidence', document, knownUrls);
}

export async function payrollAccess(req: Request) {
  return getModuleAccess(req, 'payroll');
}

export function canSeeCandidatePay(payroll: ModuleAccess, branchId: string | null | undefined) {
  return canAccessRecord(payroll, { branchId: branchId ?? null }, { allowOwn: false });
}

export function redactCandidate<T extends Record<string, unknown>>(payroll: ModuleAccess, row: T, branchId: string | null | undefined): T {
  if (canSeeCandidatePay(payroll, branchId)) return row;
  const copy: Record<string, unknown> = { ...row };
  for (const field of HIDDEN_CANDIDATE_FIELDS) if (field in copy) copy[field] = null;
  return copy as T;
}

export function stripHiddenCandidateWrites<T extends Record<string, unknown>>(data: T, canSeePay: boolean, creating: boolean): T {
  if (canSeePay) return data;
  const copy: Record<string, unknown> = { ...data };
  for (const field of creating ? PAY_CANDIDATE_FIELDS : HIDDEN_CANDIDATE_FIELDS) delete copy[field];
  return copy as T;
}

export async function assertNotPriorSigner(entityType: string, entityId: string, userId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entityId)) return;
  const prior = await prisma.audit_logs.findFirst({
    where: { module: 'hire', entity_type: entityType, entity_id: entityId, AND: [{ metadata: { path: ['actor_id'], equals: userId } }, { metadata: { path: ['signed'], equals: true } }] },
    select: { id: true },
  });
  if (prior) throw new ForbiddenError('You already created or signed this record; another person must decide this stage');
}
