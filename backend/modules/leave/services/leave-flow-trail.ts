import type { Prisma, PrismaClient } from '@prisma/client';
import { findRequestApproval, readApprovalState } from '../../approval-flows/services/approval-flow.service.js';
import type { DecisionTrail, DecisionTrailStep } from './leave-decision-trail.service.js';

type TrailDb = PrismaClient | Prisma.TransactionClient;

export async function loadLeaveFlowTrail(db: TrailDb, leaveId: string): Promise<DecisionTrail | null> {
  const instance = await findRequestApproval(db as Prisma.TransactionClient, 'leave', leaveId);
  if (!instance) return null;
  const { snapshot, decisions } = readApprovalState(instance);
  const decisionStages = snapshot.stages.filter((stage) => stage.mode !== 'CC');
  const employeeIds = [...new Set(decisionStages.flatMap((stage) => stage.groups.flat().map((person) => person.employeeId)))];
  const employees = employeeIds.length
    ? await db.employees.findMany({
        where: { id: { in: employeeIds } },
        select: { id: true, position: true, role: true, avatar_url: true },
      })
    : [];
  const byId = new Map(employees.map((employee) => [employee.id, employee]));

  const steps: DecisionTrailStep[] = decisionStages.flatMap((stage) => stage.groups.map((group, groupIndex) => ({
    id: `global:${stage.number}:${groupIndex}`,
    step: stage.number,
    flowType: 'Approver',
    condition: stage.mode === 'AND' ? 'AND' : 'OR',
    participants: group.map((person) => {
      const employee = byId.get(person.employeeId);
      return {
        id: person.employeeId,
        name: person.name,
        role: employee?.position || employee?.role || 'Approver',
        avatarUrl: employee?.avatar_url || null,
      };
    }),
    decisions: decisions
      .filter((decision) => decision.step === stage.number && decision.action !== 'cancel'
        && group.some((person) => person.employeeId === decision.employeeId))
      .map((decision) => ({
        employeeId: decision.employeeId ?? '',
        action: decision.action === 'reject' ? 'reject' as const : 'approve' as const,
        note: decision.remark,
        createdAt: decision.at,
      })),
  })));

  return { available: true, steps };
}

export async function isLeaveFlowParticipant(db: TrailDb, leaveId: string, userId: string): Promise<boolean> {
  const instance = await findRequestApproval(db as Prisma.TransactionClient, 'leave', leaveId);
  return Boolean(instance && (instance.participant_user_ids.includes(userId) || instance.requester_user_ids.includes(userId)));
}
