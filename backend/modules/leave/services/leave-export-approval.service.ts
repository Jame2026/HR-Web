import type { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { readApprovalState } from '../../approval-flows/services/approval-decision.js';
import type { FlowDecision, FlowSnapshot } from '../../approval-flows/policies/approval-policy.js';

export interface ExportApprovalEntry {
  name: string;
  status: string;
  requestedDate: string | null;
  actionDate: string | null;
  reason: string;
}

export interface LeaveExportApprovalTrail {
  supervisor: ExportApprovalEntry[];
  departmentHead: ExportApprovalEntry[];
  cc: ExportApprovalEntry[];
}

type ApprovalBucket = keyof LeaveExportApprovalTrail;

const legacySnapshotSchema = z.object({
  steps: z.array(z.object({
    id: z.string().min(1),
    step: z.number().int().positive(),
    flowType: z.string().min(1),
    participants: z.array(z.uuid()).max(100),
  }).loose()),
});

function formatEmployeeName(employee: {
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  full_name?: string | null;
}): string {
  const full = employee.display_name || employee.full_name || `${employee.last_name || ''} ${employee.first_name || ''}`.trim();
  return (full || '—').trim();
}

function decisionStatusLabel(action: FlowDecision['action'] | 'endorse'): string {
  if (action === 'approve' || action === 'endorse') return 'Approved';
  if (action === 'reject') return 'Rejected';
  return 'Voided';
}

function idleStatusLabel(instanceStatus: string, isCc: boolean): string {
  const normalized = instanceStatus.toLowerCase();
  if (normalized === 'pending') return 'Pending';
  if (normalized === 'cancelled' || normalized === 'voided') return isCc ? 'Skipped' : 'Voided';
  return isCc ? 'Notified' : 'Skipped';
}

function resolveStageBucket(
  stageMode: 'AND' | 'OR' | 'CC',
  reviewerType: string | undefined,
  trail: LeaveExportApprovalTrail,
): ApprovalBucket {
  if (stageMode === 'CC') return 'cc';
  if (reviewerType === 'department_head') return 'departmentHead';
  if (reviewerType === 'supervisor') return 'supervisor';
  return trail.supervisor.length === 0 ? 'supervisor' : 'departmentHead';
}

function resolveLegacyBucket(flowType: string): ApprovalBucket {
  const normalized = flowType.trim().toLowerCase();
  if (normalized.includes('cc') || normalized.includes('hr')) return 'cc';
  if (normalized.includes('head') || normalized.includes('hod') || normalized.includes('department')) return 'departmentHead';
  return 'supervisor';
}

function emptyTrail(): LeaveExportApprovalTrail {
  return { supervisor: [], departmentHead: [], cc: [] };
}

function buildGlobalTrail(
  instance: { status: string; created_at: Date; flow_snapshot: Prisma.JsonValue; decisions: Prisma.JsonValue },
): LeaveExportApprovalTrail {
  const trail = emptyTrail();
  let snapshot: FlowSnapshot;
  let decisions: FlowDecision[];
  try {
    const state = readApprovalState(instance);
    snapshot = state.snapshot;
    decisions = state.decisions;
  } catch {
    return trail;
  }
  const requestedDate = instance.created_at.toISOString();

  for (const stage of snapshot.stages) {
    const isCc = stage.mode === 'CC';
    for (const person of stage.groups.flat()) {
      const bucket = resolveStageBucket(stage.mode, person.reviewerType, trail);
      const matched = decisions.filter((decision) => (
        decision.employeeId === person.employeeId && (isCc || decision.step === stage.number)
      ));
      const latest = matched.at(-1);
      if (latest) {
        trail[bucket].push({
          name: person.name,
          status: decisionStatusLabel(latest.action),
          requestedDate,
          actionDate: latest.at,
          reason: latest.remark || '',
        });
      } else {
        trail[bucket].push({
          name: person.name,
          status: idleStatusLabel(instance.status, isCc),
          requestedDate,
          actionDate: null,
          reason: '',
        });
      }
    }
  }
  return trail;
}

async function loadLegacyTrails(
  db: PrismaClient,
  leaves: Array<{ id: string; status: string; created_at: Date }>,
): Promise<Map<string, LeaveExportApprovalTrail>> {
  const result = new Map<string, LeaveExportApprovalTrail>();
  if (!leaves.length) return result;
  const ids = leaves.map((leave) => leave.id);

  const [policies, events] = await Promise.all([
    db.$queryRaw<Array<{ leave_request_id: string; policy_snapshot: unknown }>>`
      SELECT leave_request_id::text, policy_snapshot
      FROM public.leave_decision_policies
      WHERE leave_request_id = ANY(${ids}::uuid[])`,
    db.$queryRaw<Array<{ leave_request_id: string; step_id: string; actor_employee_id: string; action: 'endorse' | 'approve' | 'reject'; note: string; created_at: Date }>>`
      SELECT leave_request_id::text, step_id, actor_employee_id::text, action, note, created_at
      FROM public.leave_decision_events
      WHERE leave_request_id = ANY(${ids}::uuid[])
      ORDER BY created_at, id`,
  ]);

  const leaveById = new Map(leaves.map((leave) => [leave.id, leave]));
  const policyByLeave = new Map(policies.map((row) => [row.leave_request_id, row.policy_snapshot]));
  const employeeIds = new Set<string>();
  const parsedPolicies = new Map<string, z.infer<typeof legacySnapshotSchema>>();

  for (const [leaveId, raw] of policyByLeave.entries()) {
    const parsed = legacySnapshotSchema.safeParse(raw);
    if (!parsed.success) continue;
    parsedPolicies.set(leaveId, parsed.data);
    for (const step of parsed.data.steps) {
      for (const participantId of step.participants) employeeIds.add(participantId);
    }
  }
  for (const event of events) employeeIds.add(event.actor_employee_id);

  const employees = employeeIds.size
    ? await db.employees.findMany({
        where: { id: { in: [...employeeIds] } },
        select: { id: true, first_name: true, last_name: true, display_name: true, full_name: true },
      })
    : [];
  const nameById = new Map(employees.map((employee) => [employee.id, formatEmployeeName(employee)]));

  for (const leave of leaves) {
    const trail = emptyTrail();
    const policy = parsedPolicies.get(leave.id);
    const leaveEvents = events.filter((event) => event.leave_request_id === leave.id);
    if (!policy && !leaveEvents.length) continue;

    const requestedDate = leave.created_at.toISOString();
    if (policy) {
      for (const step of policy.steps) {
        const bucket = resolveLegacyBucket(step.flowType);
        const isCc = bucket === 'cc';
        for (const participantId of step.participants) {
          const matched = leaveEvents.filter((event) => event.step_id === step.id && event.actor_employee_id === participantId);
          const latest = matched.at(-1);
          trail[bucket].push({
            name: nameById.get(participantId) || '—',
            status: latest ? decisionStatusLabel(latest.action) : idleStatusLabel(leave.status, isCc),
            requestedDate,
            actionDate: latest ? new Date(latest.created_at).toISOString() : null,
            reason: latest?.note || '',
          });
        }
      }
    } else {
      for (const event of leaveEvents) {
        trail.supervisor.push({
          name: nameById.get(event.actor_employee_id) || '—',
          status: decisionStatusLabel(event.action),
          requestedDate: leaveById.get(leave.id)?.created_at.toISOString() ?? null,
          actionDate: new Date(event.created_at).toISOString(),
          reason: event.note || '',
        });
      }
    }
    result.set(leave.id, trail);
  }
  return result;
}

export async function loadLeaveExportApprovals(
  db: PrismaClient,
  leaveIds: string[],
): Promise<Record<string, LeaveExportApprovalTrail>> {
  const uniqueIds = [...new Set(leaveIds)];
  if (!uniqueIds.length) return {};

  const [leaves, instances] = await Promise.all([
    db.leave_requests.findMany({
      where: { id: { in: uniqueIds }, deleted_at: null },
      select: { id: true, status: true, created_at: true },
    }),
    db.approval_instances.findMany({
      where: { module: 'leave', request_id: { in: uniqueIds } },
      select: { request_id: true, status: true, created_at: true, flow_snapshot: true, decisions: true },
    }),
  ]);

  const trails: Record<string, LeaveExportApprovalTrail> = {};
  const instanceByLeave = new Map(instances.map((instance) => [instance.request_id, instance]));
  const legacyLeaves: Array<{ id: string; status: string; created_at: Date }> = [];

  for (const leave of leaves) {
    const instance = instanceByLeave.get(leave.id);
    if (instance) {
      trails[leave.id] = buildGlobalTrail(instance);
    } else {
      legacyLeaves.push(leave);
    }
  }

  const legacyTrails = await loadLegacyTrails(db, legacyLeaves);
  for (const [leaveId, trail] of legacyTrails.entries()) {
    trails[leaveId] = trail;
  }

  return trails;
}
