import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import { ConflictError } from '../../../utils/http-error.js';
import { groupApprovalStages, selectActiveApprovalSteps, type ApprovalPolicyStep } from '../policies/leave-approval-policy.js';
import type { ResolvedLeavePolicy } from './leave-decision-transaction.js';

const snapshotSchema = z.object({
  steps: z.array(z.object({
    id: z.string().min(1),
    step: z.number().int().positive(),
    flowType: z.string().min(1),
    approvalCondition: z.string().optional(),
    conditionPrefix: z.string().optional(),
    condition: z.string().optional(),
    participants: z.array(z.uuid()).max(100),
  }).loose()).min(1),
});

export type TrailDecisionAction = 'endorse' | 'approve' | 'reject';

export interface DecisionTrailParticipant {
  id: string;
  name: string;
  role: string;
  avatarUrl: string | null;
}

export interface DecisionTrailStep {
  id: string;
  step: number;
  flowType: string;
  condition: 'AND' | 'OR';
  participants: DecisionTrailParticipant[];
  decisions: Array<{ employeeId: string; action: TrailDecisionAction; note: string; createdAt: string }>;
}

export interface DecisionTrail {
  available: boolean;
  legacy?: boolean;
  reason?: string;
  steps: DecisionTrailStep[];
}

type SnapshotProvider = (tx: PrismaClient, leaveId: string) => Promise<ResolvedLeavePolicy>;

function employeeName(employee: { first_name?: string | null; last_name?: string | null; display_name?: string | null; full_name?: string | null }): string {
  return (employee.display_name || employee.full_name || `${employee.last_name || ''} ${employee.first_name || ''}`.trim() || '—').trim();
}

type TrailPolicyStep = ApprovalPolicyStep & { participants: string[] };

export async function loadLeaveDecisionTrail(
  client: PrismaClient,
  leave: { id: string; status: string; days: number; reason: string | null },
  makeSnapshot: SnapshotProvider,
): Promise<DecisionTrail> {
  if (/\[Stage:\s*(?:BU Admin|Manager|Step 1|Supervisor) Endorsed/i.test(leave.reason || '')) {
    return { available: false, legacy: true, steps: [] };
  }

  if (leave.status.toLowerCase() === 'recorded') {
    return { available: false, steps: [] };
  }

  const [stored, events] = await Promise.all([
    client.$queryRaw<Array<{ policy_snapshot: unknown }>>`
      SELECT policy_snapshot FROM public.leave_decision_policies WHERE leave_request_id = ${leave.id}::uuid`,
    client.$queryRaw<Array<{ step_id: string; actor_employee_id: string; action: TrailDecisionAction; note: string; created_at: Date }>>`
      SELECT step_id, actor_employee_id, action, note, created_at FROM public.leave_decision_events
      WHERE leave_request_id = ${leave.id}::uuid ORDER BY created_at, id`,
  ]);

  const pending = leave.status.toLowerCase() === 'pending';
  if (!stored.length && !events.length && !pending) {
    return { available: false, steps: [] };
  }

  let candidate: unknown;
  if (stored.length) {
    candidate = stored[0].policy_snapshot;
  } else {
    try {
      candidate = await makeSnapshot(client, leave.id);
    } catch (error) {
      const reason = error instanceof ConflictError ? error.message : 'Leave approval policy cannot be resolved';
      return { available: false, reason, steps: [] };
    }
  }

  const parsed = snapshotSchema.safeParse(candidate);
  if (!parsed.success) return { available: false, reason: 'Leave approval policy is incomplete', steps: [] };

  const active = selectActiveApprovalSteps(parsed.data.steps as TrailPolicyStep[], leave.days);
  if (!Array.isArray(active)) return { available: false, reason: active.reason, steps: [] };
  const groupedStages = groupApprovalStages(active);
  if (!Array.isArray(groupedStages)) return { available: false, reason: groupedStages.reason, steps: [] };

  const participants = [...new Set(active.flatMap((step) => step.participants))];
  const employees = participants.length
    ? await client.employees.findMany({
        where: { id: { in: participants }, deleted_at: null },
        select: { id: true, first_name: true, last_name: true, display_name: true, full_name: true, role: true, position: true, avatar_url: true },
      })
    : [];
  const byId = new Map(employees.map((employee) => [employee.id, employee]));

  const steps: DecisionTrailStep[] = [];
  for (const stage of groupedStages) {
    for (const step of stage.steps) {
      if (!step.participants.length && stage.operator === 'OR') continue;
      steps.push({
        id: step.id,
        step: stage.number,
        flowType: step.flowType,
        condition: stage.operator,
        participants: step.participants.map((id: string) => {
          const employee = byId.get(id);
          return {
            id,
            name: employee ? employeeName(employee) : '—',
            role: employee?.position || employee?.role || step.flowType,
            avatarUrl: employee?.avatar_url || null,
          };
        }),
        decisions: events
          .filter((event) => event.step_id === step.id)
          .map((event) => ({
            employeeId: event.actor_employee_id,
            action: event.action,
            note: event.note,
            createdAt: new Date(event.created_at).toISOString(),
          })),
      });
    }
  }

  return { available: true, steps };
}
