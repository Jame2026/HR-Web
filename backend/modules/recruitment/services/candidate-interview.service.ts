import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';

export class CandidateInterviewService {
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
  async deleteInterview(interviewId: string) {
    return prisma.interviews.update({ where: { id: interviewId }, data: { deleted_at: new Date() } });
  }

}
