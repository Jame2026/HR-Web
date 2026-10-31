import assert from 'node:assert/strict';
import test from 'node:test';
import * as serverTemplates from '../../services/onboarding-templates.js';
import { buildInitialItems, employeeFromCandidate, fillFromCandidate, type CandidateLike } from '../../services/onboarding-start.service.js';

const cand: CandidateLike = {
  id: 'c1', full_name: 'Dara Sok Chan', email: 'dara@test.local', phone: '012', candidate_code: 'C-1', location: 'PP',
  education: 'BSc', work_experience: null, skills: ['excel'], languages: ['km'], expected_salary: 500, notice_period: null,
  resume_url: 'https://files/cv.pdf', resume_name: 'cv.pdf',
  documents: [
    { name: 'Photo 4x6', url: 'https://files/photo.jpg', doc_slot_key: 'photo_4x6' },
    { name: 'National ID', url: 'https://files/id.jpg', doc_slot_key: 'national_id_front' },
    { name: 'Bank book', url: 'https://files/bank.jpg' },
    { name: 'Placeholder', url: '#pending' },
  ],
};
const start = new Date('2026-10-01T08:00:00Z');

test('server templates match the client copy', async () => {
  const path = '../../../client/src/lib/onboardingConstants.ts';
  const client = await import(path);
  for (const key of ['DOC_TO_TASK', 'TASK_TO_DOC', 'ONBOARDING_DOCUMENT_TEMPLATES', 'STAGE_DEFAULT_DUE_DAYS', 'CATEGORY_TO_STAGE', 'ONBOARDING_DEFAULT_CHECKLIST_TASKS']) {
    assert.deepEqual((serverTemplates as Record<string, unknown>)[key], client[key], key);
  }
});

test('a hired candidate becomes an onboarding employee', () => {
  const emp = employeeFromCandidate(cand, { title: 'Clerk', department: 'Ops', branch_id: 'b1' }, { now: start });
  assert.equal(emp.first_name, 'Dara');
  assert.equal(emp.last_name, 'Sok Chan');
  assert.equal(emp.branch_id, 'b1');
  assert.equal(emp.status, 'onboarding');
  assert.equal(emp.avatar_url, 'https://files/photo.jpg');
  assert.deepEqual(emp.join_date, new Date('2026-10-15T08:00:00Z'));
  assert.equal(employeeFromCandidate(cand, null, { branchId: 'b2' }).branch_id, 'b2');
  assert.equal(employeeFromCandidate({ ...cand, full_name: 'Mono' }, null, {}).last_name, '-');
});

test('an existing employee keeps their own values', () => {
  const filled = fillFromCandidate({ location: 'SR', skills: [], resume_url: null, candidate_code: null }, cand);
  assert.equal(filled.location, 'SR');
  assert.deepEqual(filled.skills, ['excel']);
  assert.equal(filled.resume_url, 'https://files/cv.pdf');
  assert.equal(filled.candidate_code, 'C-1');
});

test('candidate files become completed documents and tick their tasks', () => {
  const { documents, tasks } = buildInitialItems({
    requestId: 'r1', employeeId: 'e1', startedAt: start, resume: { url: cand.resume_url, name: cand.resume_name },
    candidateDocs: cand.documents as never,
  });
  const names = documents.map((d) => d.document_name);
  assert.equal(names[0], 'Candidate CV & Credentials');
  assert.ok(names.includes('ID Verification') && names.includes('Bank Details Form'));
  assert.equal(names.filter((n) => n === 'ID Verification').length, 1, 'template not duplicated');
  assert.ok(!documents.some((d) => d.file_url === '#pending'), 'placeholders skipped');
  assert.equal(documents.find((d) => d.document_name === 'Offer Letter')?.status, 'pending');
  assert.equal(tasks.length, serverTemplates.ONBOARDING_DEFAULT_CHECKLIST_TASKS.length);
  assert.equal(tasks.find((t) => t.task_name === 'Verify National ID / Passport & Proof of Address')?.completed, true);
  assert.equal(tasks.find((t) => t.task_name === 'Sign Offer Letter & Employment Terms')?.completed, false);
  assert.deepEqual(tasks[0].due_date, new Date('2026-10-04'));
});

test('selected documents limit templates and tasks', () => {
  const { documents, tasks } = buildInitialItems({
    requestId: 'r1', employeeId: 'e1', startedAt: start, resume: { url: null, name: null }, candidateDocs: [], selectedDocNames: ['Offer Letter', 'Laptop Assignment'],
  });
  assert.deepEqual(documents.map((d) => d.document_name), ['Offer Letter', 'Laptop Assignment']);
  assert.deepEqual(tasks.map((t) => t.task_name), ['Sign Offer Letter & Employment Terms', 'Provision Laptop & Workstation Hardware']);
});
