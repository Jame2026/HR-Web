import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { NotFoundError } from '../../../utils/http-error.js';

function extractPanelIds(notes: string): string[] {
  const length = notes.length;
  const nextNonSpace = new Uint32Array(length + 1);
  const nextLineBreak = new Uint32Array(length + 1);
  const nextClosingBracket = new Uint32Array(length + 1);
  nextNonSpace[length] = nextLineBreak[length] = nextClosingBracket[length] = length;
  for (let i = length - 1; i >= 0; i--) {
    nextNonSpace[i] = /\s/.test(notes[i]) ? nextNonSpace[i + 1] : i;
    nextLineBreak[i] = /[\r\n\u2028\u2029]/.test(notes[i]) ? i : nextLineBreak[i + 1];
    nextClosingBracket[i] = notes[i] === ']' ? i : nextClosingBracket[i + 1];
  }
  for (const match of notes.matchAll(/\[PanelIds:/gi)) {
    const start = nextNonSpace[match.index + match[0].length];
    const end = nextClosingBracket[start];
    if (end < length && end < nextLineBreak[start]) {
      return notes.slice(start, end).split(',').map((id) => id.trim()).filter(Boolean);
    }
  }
  return [];
}

type Actor = { name: string; role: string };

async function auditInterview(tx: Prisma.TransactionClient, candidateId: string, interviewId: string, action: string, description: string, actor: Actor) {
  const candidate = await tx.candidates.findUnique({ where: { id: candidateId }, select: { job_postings: { select: { branch_id: true } } } });
  await tx.audit_logs.create({ data: { module: 'hire', entity_type: 'interview', entity_id: interviewId, action, description, branch_id: candidate?.job_postings?.branch_id ?? null, actor_name: actor.name, actor_role: actor.role, metadata: { candidate_id: candidateId } } });
}

export class CandidateInterviewService {
  async recordEvaluation(candidateId: string, input: { interviewId?: string; interviewerId: string | null; date: Date; score: number; feedback: string; notes: string; documents?: unknown[]; evidence?: Record<string, unknown> }, actor: Actor) {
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
      await auditInterview(tx, candidateId, interview.id, 'updated', 'Recorded candidate interview evaluation', actor);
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
    const panelIds = interview.notes ? extractPanelIds(interview.notes) : [];
    return panelIds.includes(employeeId);
  }
  async getInterviewForPanel(candidateId: string, interviewId: string, employeeId?: string | null) {
    if (!await this.isAssignedInterviewPanelMember(candidateId, interviewId, employeeId)) return null;
    return prisma.interviews.findFirst({ where: { id: interviewId, candidate_id: candidateId, deleted_at: null }, select: { status: true } });
  }
  async getAssignedInterview(interviewId: string, employeeId?: string | null) {
    if (!employeeId) return null;
    const interview = await prisma.interviews.findFirst({ where: { id: interviewId, deleted_at: null }, select: { candidate_id: true } });
    return interview ? this.getInterviewForPanel(interview.candidate_id, interviewId, employeeId) : null;
  }
  async isActiveEmployee(employeeId: string) {
    return Boolean(await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null, status: { notIn: ['exited', 'inactive', 'terminated', 'resigned'] } }, select: { id: true } }));
  }

  async createInterview(candidateId: string, input: { interviewer_id: string | null; scheduled_at: Date; duration_minutes: number; type: string; notes: string | null }, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      const interview = await tx.interviews.create({ data: { candidate_id: candidateId, ...input, status: 'scheduled' } });
      await auditInterview(tx, candidateId, interview.id, 'created', 'Scheduled candidate interview', actor);
      const candidate = await tx.candidates.findUnique({ where: { id: candidateId }, select: { full_name: true, assigned_recruiter_id: true, job_postings: { select: { title: true } } } });
      return { interview, candidate };
    });
  }
  async updateInterview(interviewId: string, input: { candidate_id: string; interviewer_id: string | null; scheduled_at: Date; duration_minutes: number; type: string; notes: string | null }, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      const interview = await tx.interviews.update({ where: { id: interviewId }, data: input });
      await auditInterview(tx, input.candidate_id, interviewId, 'updated', 'Updated candidate interview', actor);
      return interview;
    });
  }
  async saveInterviewFeedback(interviewId: string, score: number, feedback: string | null, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      const interview = await tx.interviews.update({ where: { id: interviewId }, data: { score, feedback, status: 'completed' }, include: { candidates: { select: { id: true, full_name: true, assigned_recruiter_id: true, job_postings: { select: { title: true } } } }, employees: { select: { first_name: true, last_name: true } } } });
      await auditInterview(tx, interview.candidate_id, interviewId, 'updated', 'Saved interview feedback', actor);
      return interview;
    });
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
  async deleteInterview(interviewId: string, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      const result = await tx.interviews.updateMany({ where: { id: interviewId, deleted_at: null }, data: { deleted_at: new Date() } });
      if (!result.count) throw new NotFoundError('Interview not found');
      const interview = await tx.interviews.findUniqueOrThrow({ where: { id: interviewId } });
      await auditInterview(tx, interview.candidate_id, interviewId, 'deleted', 'Deleted candidate interview', actor);
      return interview;
    });
  }

}
