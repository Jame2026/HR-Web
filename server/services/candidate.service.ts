import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { NotFoundError } from '../utils/http-error.js';

export class CandidateService {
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

  async updateDocuments(id: string, documents: Prisma.InputJsonValue) {
    const result = await prisma.candidates.updateMany({ where: { id, deleted_at: null }, data: { documents } });
    if (!result.count) throw new NotFoundError('Candidate not found');
    return prisma.candidates.findUniqueOrThrow({ where: { id }, select: { id: true, documents: true } });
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
