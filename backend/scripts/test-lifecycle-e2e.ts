import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { createApp } from '../app.js';
import { prisma } from '../config/database.js';
import { tokenService } from '../modules/auth/services/token.service.js';

const suffix = randomUUID();
let sessionId: string | null = null;
let jobId: string | null = null;
let candidateId: string | null = null;
let employeeId: string | null = null;
let onboardingId: string | null = null;
let offboardingId: string | null = null;
let offboardingTaskId: string | null = null;
let offerId: string | null = null;
let contractId: string | null = null;
const serverRef: { current?: Server } = {};
const workflowFailures: string[] = [];

async function main() {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, app_roles: { is_admin: true } },
    include: { app_roles: true },
  });
  if (!assignment?.user_id) throw new Error('A current administrator assignment is required for lifecycle E2E');
  const branches = await prisma.branches.findMany({ select: { id: true }, take: 1, orderBy: { id: 'asc' } });
  if (!branches.length) throw new Error('At least one branch is required for lifecycle E2E');

  const session = await tokenService.createSession(
    { id: assignment.user_id, email: assignment.email ?? undefined },
    'Lifecycle E2E',
    '127.0.0.1',
  );
  sessionId = session.sessionId;

  const app = createApp();
  const listening = await new Promise<Server>((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  serverRef.current = listening;
  const address = listening.address();
  if (!address || typeof address === 'string') throw new Error('Could not determine lifecycle E2E port');
  const base = `http://127.0.0.1:${address.port}/api/v1`;
  const headers = { Authorization: `Bearer ${session.accessToken}`, 'Content-Type': 'application/json' };

  const job = await prisma.job_postings.create({
    data: { title: `Lifecycle E2E ${suffix}`, branch_id: branches[0].id, status: 'active' },
    select: { id: true },
  });
  jobId = job.id;
  const candidate = await prisma.candidates.create({
    data: {
      full_name: `Lifecycle ${suffix}`, email: `lifecycle_${suffix}@example.test`, job_posting_id: job.id, candidate_code: `LC_${suffix}`,
      resume_url: `https://e2e.example.test/${suffix}-resume.pdf`, resume_name: 'Lifecycle resume.pdf',
      documents: [
        { name: 'National ID Card.pdf', url: `https://e2e.example.test/${suffix}-id.pdf`, doc_slot_key: 'national_id' },
        { name: 'Bank Proof.pdf', url: `https://e2e.example.test/${suffix}-bank.pdf`, doc_slot_key: 'bank_account_proof' },
      ],
    },
    select: { id: true },
  });
  candidateId = candidate.id;

  const write = async (path: string, body: unknown) => {
    const response = await fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    const result = await response.json() as { data?: any; message?: string };
    if (!response.ok) throw new Error(`${path} failed (${response.status}): ${result.message}`);
    return result.data;
  };
  const offer = await write('/recruitment/offers', {
    candidate_id: candidate.id, base_salary: 100, target_start_date: '2027-01-01',
  });
  offerId = offer.id;
  try {
    for (const status of ['pending_hr_manager', 'pending_hr_director', 'pending_chairwoman', 'approved']) {
      const approved = await write(`/recruitment/offers/${offerId}/decision`, { action: 'approve' });
      if (approved.status !== status) throw new Error(`Offer approval expected ${status}, received ${approved.status}`);
    }
    for (const [action, status] of [['issue', 'issued'], ['accept', 'accepted']]) {
      const updated = await write(`/recruitment/offers/${offerId}/decision`, { action });
      if (updated.status !== status) throw new Error(`Offer ${action} expected ${status}, received ${updated.status}`);
    }
    const persistedOffer = await prisma.offer_letters.findUniqueOrThrow({ where: { id: offerId! } });
    if (persistedOffer.status !== 'accepted') throw new Error('Accepted offer was not persisted');
    console.log('PASS offer creation, four approval stages, issue and acceptance');
  } catch (error) {
    workflowFailures.push(`Offer workflow: ${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    const contract = await write('/recruitment/contracts', {
      candidate_id: candidate.id, offer_id: offerId, position_title: 'Lifecycle E2E',
      department: 'E2E', business_unit_name: 'E2E', contract_type: 'probationary',
      start_date: '2027-01-01', probation_months: 3, monthly_salary: 100, currency: 'USD',
    });
    contractId = contract.id;
    for (const stage of ['hr_director_approval', 'chairwoman_approval', 'issued', 'signed', 'completed']) {
      const updated = await write(`/recruitment/contracts/${contractId}/advance`, { stage });
      if (updated.status !== stage) throw new Error(`Contract expected ${stage}, received ${updated.status}`);
    }
    const persistedContract = await prisma.employment_contracts.findUniqueOrThrow({ where: { id: contractId! } });
    if (persistedContract.status !== 'completed' || !persistedContract.signed_by_candidate || !persistedContract.signed_by_company) {
      throw new Error('Completed and signed contract was not persisted');
    }
    console.log('PASS contract creation, approvals, issue, signature and completion');
  } catch (error) {
    workflowFailures.push(`Contract workflow: ${error instanceof Error ? error.message : String(error)}`);
  }

  const started = await fetch(`${base}/onboarding/start`, {
    method: 'POST', headers, body: JSON.stringify({ candidateId: candidate.id }),
  });
  const startBody = await started.json() as { data?: { employeeId?: string; request?: { id?: string } }; message?: string };
  if (!started.ok || !startBody.data?.employeeId || !startBody.data.request?.id) {
    throw new Error(`Candidate onboarding start failed (${started.status}): ${JSON.stringify(startBody)}`);
  }
  employeeId = startBody.data.employeeId;
  onboardingId = startBody.data.request.id;

  const [employee, hiredCandidate, documents, checklist] = await Promise.all([
    prisma.employees.findUnique({ where: { id: employeeId }, select: { status: true, resume_url: true, resume_name: true, documents: true } }),
    prisma.candidates.findUnique({ where: { id: candidate.id }, select: { stage: true } }),
    prisma.onboarding_documents.findMany({ where: { onboarding_request_id: onboardingId }, select: { document_name: true, file_url: true, file_name: true, status: true } }),
    prisma.onboarding_checklist_tasks.count({ where: { onboarding_request_id: onboardingId } }),
  ]);
  const candidateResume = documents.find((document) => document.document_name === 'Candidate CV & Credentials');
  const nationalId = documents.find((document) => document.document_name === 'ID Verification');
  const bankProof = documents.find((document) => document.document_name === 'Bank Details Form');
  const copiedEmployeeDocuments = employee?.documents as unknown as Array<{ name?: string; url?: string }> | null;
  if (employee?.status !== 'onboarding' || hiredCandidate?.stage !== 'hired' || !documents.length || !checklist
    || employee.resume_url !== `https://e2e.example.test/${suffix}-resume.pdf` || employee.resume_name !== 'Lifecycle resume.pdf'
    || !copiedEmployeeDocuments?.some((document) => document.url === `https://e2e.example.test/${suffix}-id.pdf`)
    || !copiedEmployeeDocuments?.some((document) => document.url === `https://e2e.example.test/${suffix}-bank.pdf`)
    || candidateResume?.file_url !== employee.resume_url || candidateResume?.status !== 'complete'
    || nationalId?.file_url !== `https://e2e.example.test/${suffix}-id.pdf`
    || bankProof?.file_url !== `https://e2e.example.test/${suffix}-bank.pdf`) {
    throw new Error('Candidate hire did not atomically create onboarding records and update statuses');
  }
  console.log(`PASS onboarding candidate hire: ${documents.length} documents transferred, ${checklist} checklist tasks`);

  const firstTask = await prisma.onboarding_checklist_tasks.findFirst({
    where: { onboarding_request_id: onboardingId },
    select: { id: true },
  });
  if (!firstTask) throw new Error('Onboarding checklist task was not created');
  const completedChecklist = await fetch(`${base}/onboarding/checklist-tasks/${firstTask.id}`, {
    method: 'PATCH', headers, body: JSON.stringify({ completed: true }),
  });
  const checklistBody = await completedChecklist.json() as { data?: { completed?: boolean }; message?: string };
  if (!completedChecklist.ok || checklistBody.data?.completed !== true) {
    throw new Error(`Onboarding checklist completion failed (${completedChecklist.status}): ${JSON.stringify(checklistBody)}`);
  }
  const checklistAudit = await prisma.audit_logs.findFirst({
    where: { entity_id: firstTask.id, module: 'onboarding', action: 'updated' },
  });
  if (!checklistAudit) throw new Error('Checklist completion did not record its audit event');
  console.log('PASS onboarding checklist task completion');

  const offboarding = await fetch(`${base}/offboarding/requests`, {
    method: 'POST', headers, body: JSON.stringify({ employee_id: employeeId, reason: `E2E ${suffix}`, status: 'notice_period' }),
  });
  const offboardingBody = await offboarding.json() as { data?: { id?: string }; message?: string };
  if (!offboarding.ok || !offboardingBody.data?.id) {
    throw new Error(`Offboarding request creation failed (${offboarding.status}): ${JSON.stringify(offboardingBody)}`);
  }
  offboardingId = offboardingBody.data.id;
  console.log('PASS offboarding request creation');

  const requestStatus = await fetch(`${base}/offboarding/requests/${offboardingId}`, {
    method: 'PATCH', headers, body: JSON.stringify({ status: 'completed' }),
  });
  const requestStatusBody = await requestStatus.json() as { data?: { status?: string }; message?: string };
  if (!requestStatus.ok || requestStatusBody.data?.status !== 'completed') {
    throw new Error(`Offboarding status update failed (${requestStatus.status}): ${JSON.stringify(requestStatusBody)}`);
  }
  console.log('PASS offboarding request status update');

  const createdTask = await fetch(`${base}/offboarding/tasks`, {
    method: 'POST', headers,
    body: JSON.stringify({ offboarding_id: offboardingId, title: `Clearance ${suffix}`, type: 'asset_clearance', status: 'pending' }),
  });
  const taskBody = await createdTask.json() as { data?: { id?: string }; message?: string };
  if (!createdTask.ok || !taskBody.data?.id) throw new Error(`Offboarding task creation failed (${createdTask.status}): ${JSON.stringify(taskBody)}`);
  offboardingTaskId = taskBody.data.id;

  const completed = await fetch(`${base}/offboarding/tasks/${offboardingTaskId}`, {
    method: 'PATCH', headers, body: JSON.stringify({ status: 'completed' }),
  });
  const completedBody = await completed.json() as { data?: { status?: string }; message?: string };
  if (!completed.ok || completedBody.data?.status !== 'completed') {
    throw new Error(`Offboarding clearance update failed (${completed.status}): ${JSON.stringify(completedBody)}`);
  }
  console.log('PASS offboarding asset clearance task completion');
  if (workflowFailures.length) throw new Error(workflowFailures.join('\n'));
}

let runError: unknown;
try {
  await main();
} catch (error) {
  runError = error;
} finally {
  if (serverRef.current) {
    serverRef.current.closeAllConnections();
    serverRef.current.close();
  }
  if (offboardingTaskId) {
    await prisma.audit_logs.deleteMany({ where: { entity_id: offboardingTaskId } });
    await prisma.offboarding_tasks.deleteMany({ where: { id: offboardingTaskId } });
  }
  if (offboardingId) {
    await prisma.audit_logs.deleteMany({ where: { entity_id: offboardingId } });
    await prisma.offboarding_requests.deleteMany({ where: { id: offboardingId } });
  }
  if (onboardingId) {
    await prisma.audit_logs.deleteMany({ where: { entity_id: onboardingId } });
    const checklistRows = await prisma.onboarding_checklist_tasks.findMany({ where: { onboarding_request_id: onboardingId }, select: { id: true } });
    if (checklistRows.length) await prisma.audit_logs.deleteMany({ where: { entity_id: { in: checklistRows.map((row) => row.id) } } });
    await prisma.onboarding_checklist_tasks.deleteMany({ where: { onboarding_request_id: onboardingId } });
    await prisma.onboarding_documents.deleteMany({ where: { onboarding_request_id: onboardingId } });
    await prisma.onboarding_requests.deleteMany({ where: { id: onboardingId } });
  }
  if (employeeId) await prisma.employees.deleteMany({ where: { id: employeeId } });
  if (contractId) {
    await prisma.audit_logs.deleteMany({ where: { entity_id: contractId } });
    await prisma.employment_contracts.deleteMany({ where: { id: contractId } });
  }
  if (offerId) {
    await prisma.audit_logs.deleteMany({ where: { entity_id: offerId } });
    await prisma.offer_letters.deleteMany({ where: { id: offerId } });
  }
  if (candidateId) {
    await prisma.audit_logs.deleteMany({ where: { entity_id: candidateId } });
    await prisma.candidate_applications.deleteMany({ where: { candidate_id: candidateId } });
    await prisma.candidates.deleteMany({ where: { id: candidateId } });
  }
  if (jobId) await prisma.job_postings.deleteMany({ where: { id: jobId } });
  if (sessionId) await prisma.user_sessions.deleteMany({ where: { id: sessionId } });
  await prisma.$disconnect();
}
if (runError) {
  console.error(runError);
  process.exit(1);
}
process.exit(0);
