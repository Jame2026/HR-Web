/**
 * Recruitment E2E checks against DATABASE_URL. Creates uniquely identified fixtures
 * and removes them in finally blocks so it can run against a populated database.
 */
import { randomUUID } from 'node:crypto';
import { prisma } from '../config/database.js';
import { candidateService } from '../modules/recruitment/services/candidate.service.js';

let passed = 0;
let failed = 0;

async function check(name: string, run: () => Promise<void>) {
  try {
    await run();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function main() {
  const branches = await prisma.branches.findMany({ select: { id: true }, take: 2, orderBy: { id: 'asc' } });
  if (branches.length < 2) throw new Error('Recruitment E2E requires two existing branches');

  const suffix = randomUUID();
  let jobId: string | null = null;
  let recruiterId: string | null = null;
  let candidateId: string | null = null;
  try {
    const job = await prisma.job_postings.create({
      data: { title: `E2E Recruitment ${suffix}`, branch_id: branches[0].id, status: 'active' },
      select: { id: true },
    });
    jobId = job.id;

    const recruiter = await prisma.employees.create({
      data: {
        first_name: 'E2E', last_name: 'Recruiter',
        email: `e2e_recruiter_${suffix}@example.test`, branch_id: branches[1].id,
      },
      select: { id: true },
    });
    recruiterId = recruiter.id;

    const candidate = await prisma.candidates.create({
      data: {
        full_name: `E2E Candidate ${suffix}`,
        email: `e2e_candidate_${suffix}@example.test`,
        candidate_code: `E2E_${suffix}`,
        job_posting_id: job.id,
      },
      select: { id: true },
    });
    candidateId = candidate.id;

    await check('cross-branch recruiter assignment is rejected without mutation', async () => {
      let rejected = false;
      try {
        await candidateService.updateCandidateProfile(
          candidate.id,
          { id: candidate.id, deleted_at: null },
          { assigned_recruiter_id: recruiter.id },
          { name: 'Recruitment E2E', role: 'Admin' },
        );
      } catch (error) {
        rejected = error instanceof Error && error.message.includes('Recruiter must belong to the job branch');
      }
      if (!rejected) throw new Error('cross-branch recruiter assignment was not rejected');
      const saved = await prisma.candidates.findUnique({
        where: { id: candidate.id },
        select: { assigned_recruiter_id: true },
      });
      if (saved?.assigned_recruiter_id) throw new Error('candidate assignment changed despite rejection');
    });
  } finally {
    if (candidateId) await prisma.audit_logs.deleteMany({ where: { entity_id: candidateId } });
    if (candidateId) await prisma.candidates.deleteMany({ where: { id: candidateId } });
    if (jobId) await prisma.job_postings.deleteMany({ where: { id: jobId } });
    if (recruiterId) await prisma.employees.deleteMany({ where: { id: recruiterId } });
  }

  console.log(`Recruitment E2E result: ${passed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
