/**
 * Starting onboarding, for an existing employee or by hiring a candidate (POST /onboarding/start).
 * Ported from client/src/lib/onboarding.ts and onboardingCandidate.ts so that the employee, the
 * candidate's hired stage, the request, its documents and its checklist are written in one transaction.
 * The builders below are pure; startOnboarding runs them inside the caller's transaction.
 */
import type { Prisma } from '@prisma/client';
import { hasModelField } from './model-fields.js';
import {
  CATEGORY_TO_STAGE, ONBOARDING_DEFAULT_CHECKLIST_TASKS, ONBOARDING_DOCUMENT_TEMPLATES, STAGE_DEFAULT_DUE_DAYS, TASK_TO_DOC,
} from './onboarding-templates.js';

export interface CandidateDoc { name?: string | null; url?: string | null; doc_slot_key?: string | null }
export interface CandidateLike {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  candidate_code: string | null;
  location: string | null;
  education: string | null;
  work_experience: string | null;
  skills: string[];
  languages: string[];
  expected_salary: Prisma.Decimal | number | null;
  notice_period: string | null;
  resume_url: string | null;
  resume_name: string | null;
  documents: unknown;
}

const DAY_MS = 86_400_000;
const addDays = (from: Date, days: number) => new Date(from.getTime() + days * DAY_MS);
export const candidateDocs = (documents: unknown): CandidateDoc[] =>
  (Array.isArray(documents) ? documents : []).filter((d): d is CandidateDoc => Boolean(d) && typeof d === 'object');

/** Employee fields for a hired candidate (new or matched employee). */
export function employeeFromCandidate(
  cand: CandidateLike,
  job: { title: string | null; department: string | null; branch_id: string | null } | null,
  opts: { branchId?: string | null; joinDate?: Date; defaultWorkLocationId?: string | null; now?: Date },
): Record<string, unknown> {
  const parts = cand.full_name.trim().split(/\s+/);
  const docs = candidateDocs(cand.documents);
  // 4x6 photo becomes the avatar.
  const photo = docs.find((d) => (d.doc_slot_key
    ? d.doc_slot_key === 'photo_4x6'
    : /4x6|headshot|portrait/i.test(d.name || '') && !/id|card|national|birth|family|bank|degree|cert/i.test(d.name || '')));
  const data: Record<string, unknown> = {
    first_name: parts[0] || cand.full_name,
    last_name: parts.slice(1).join(' ') || '-',
    email: cand.email,
    phone: cand.phone,
    role: job?.title || 'New Hire',
    department: job?.department || 'General',
    branch_id: opts.branchId || job?.branch_id || null,
    status: 'onboarding',
    join_date: opts.joinDate ?? addDays(opts.now ?? new Date(), 14),
    candidate_id: cand.id,
    candidate_code: cand.candidate_code,
    location: cand.location,
    education: cand.education,
    work_experience: cand.work_experience,
    skills: cand.skills,
    languages: cand.languages,
    expected_salary: cand.expected_salary,
    notice_period: cand.notice_period,
    resume_url: cand.resume_url,
    resume_name: cand.resume_name,
    avatar_url: photo?.url || null,
  };
  if (hasModelField('employees', 'documents')) data.documents = docs;
  if (opts.defaultWorkLocationId !== undefined) data.default_work_location_id = opts.defaultWorkLocationId;
  return data;
}

/** Candidate details an existing employee is missing (the employee's own values win). */
export function fillFromCandidate(emp: Partial<CandidateLike> & { candidate_code?: string | null }, cand: CandidateLike): Record<string, unknown> {
  return {
    candidate_id: cand.id,
    candidate_code: emp.candidate_code || cand.candidate_code,
    location: emp.location || cand.location,
    education: emp.education || cand.education,
    work_experience: emp.work_experience || cand.work_experience,
    skills: emp.skills?.length ? emp.skills : cand.skills,
    languages: emp.languages?.length ? emp.languages : cand.languages,
    expected_salary: emp.expected_salary ?? cand.expected_salary,
    notice_period: emp.notice_period || cand.notice_period,
    resume_url: emp.resume_url || cand.resume_url,
    resume_name: emp.resume_name || cand.resume_name,
  };
}

/** Initial onboarding documents and checklist tasks for a new request. */
export function buildInitialItems(input: {
  requestId: string;
  employeeId: string;
  startedAt: Date;
  resume: { url: string | null; name: string | null };
  candidateDocs: CandidateDoc[];
  selectedDocNames?: string[] | null;
}) {
  const { requestId, employeeId, startedAt } = input;
  const documents: Prisma.onboarding_documentsCreateManyInput[] = [];
  const completedTasks = new Set<string>();

  if (input.resume.url) {
    documents.push({
      onboarding_request_id: requestId, employee_id: employeeId, document_name: 'Candidate CV & Credentials', stage: 'document',
      status: 'complete', file_url: input.resume.url, file_name: input.resume.name || 'Master_Resume.pdf',
      notes: 'Transferred automatically from candidate recruitment record', due_date: addDays(startedAt, STAGE_DEFAULT_DUE_DAYS.document ?? 3),
    });
  }
  for (const doc of input.candidateDocs) {
    if (!doc.url || doc.url.startsWith('#')) continue;
    const name = (doc.name || '').toLowerCase();
    let template: string | null = null;
    if (doc.doc_slot_key?.includes('national_id') || name.includes('national id') || name.includes('id card')) {
      template = 'ID Verification';
      completedTasks.add('Verify National ID / Passport & Proof of Address');
    } else if (doc.doc_slot_key === 'bank_account_proof' || name.includes('bank')) {
      template = 'Bank Details Form';
      completedTasks.add('Submit Bank Account & Tax Filing Details');
    } else if (name.includes('offer') || name.includes('acceptance')) {
      template = 'Offer Letter';
      completedTasks.add('Sign Offer Letter & Employment Terms');
    }
    documents.push({
      onboarding_request_id: requestId, employee_id: employeeId, document_name: template || doc.name || 'Candidate document', stage: 'document',
      status: 'complete', file_url: doc.url, file_name: doc.name || null, notes: 'Transferred from Candidate Pre-boarding Portal', due_date: addDays(startedAt, 3),
    });
  }

  const allowed = input.selectedDocNames ? new Set(input.selectedDocNames) : null;
  const existing = new Set(documents.map((d) => d.document_name));
  for (const [stage, templates] of Object.entries(ONBOARDING_DOCUMENT_TEMPLATES)) {
    const due = addDays(startedAt, STAGE_DEFAULT_DUE_DAYS[stage] ?? 7);
    for (const name of templates) {
      if ((allowed && !allowed.has(name)) || existing.has(name)) continue;
      documents.push({ onboarding_request_id: requestId, employee_id: employeeId, document_name: name, stage, status: 'pending', due_date: due });
    }
  }

  const tasks: Prisma.onboarding_checklist_tasksCreateManyInput[] = ONBOARDING_DEFAULT_CHECKLIST_TASKS
    .filter((t) => {
      if (!allowed) return true;
      const doc = TASK_TO_DOC[t.task_name];
      return doc ? allowed.has(doc) : false;
    })
    .map((t, idx) => ({
      onboarding_request_id: requestId, task_name: t.task_name, description: t.description, category: t.category, priority: t.priority,
      sort_order: idx + 1, completed: completedTasks.has(t.task_name),
      // Date only, as the checklist screens expect.
      due_date: new Date(addDays(startedAt, STAGE_DEFAULT_DUE_DAYS[CATEGORY_TO_STAGE[t.category]] ?? 7).toISOString().slice(0, 10)),
    }));
  return { documents, tasks };
}
