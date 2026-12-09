import { prisma } from '../../../config/database.js';

export interface LeaveApprover {
  id: string;
  name: string;
  action: string;
  at: string;
}

type DecisionRow = { leave_request_id: string; actor_employee_id: string; action: string; created_at: Date };

const CACHE_LIMIT = 4;

function displayName(employee: {
  display_name?: string | null;
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  employee_code?: string | null;
}): string {
  return (
    employee.display_name?.trim()
    || employee.full_name?.trim()
    || `${employee.last_name || ''} ${employee.first_name || ''}`.trim()
    || employee.employee_code
    || '—'
  );
}

export async function attachApprovers<T extends { id: string }>(rows: T[]): Promise<Array<T & { approvers: LeaveApprover[] }>> {
  if (!rows.length) return rows.map((row) => ({ ...row, approvers: [] }));

  let decisions: DecisionRow[];
  try {
    decisions = await prisma.$queryRaw<DecisionRow[]>`
      SELECT leave_request_id, actor_employee_id, action, created_at
      FROM public.leave_decision_events
      WHERE leave_request_id = ANY(${rows.map((row) => row.id)}::uuid[])
        AND action IN ('approve', 'reject')
      ORDER BY created_at DESC, id DESC`;
  } catch {
    return rows.map((row) => ({ ...row, approvers: [] }));
  }
  if (!decisions.length) return rows.map((row) => ({ ...row, approvers: [] }));

  const actorIds = [...new Set(decisions.map((decision) => decision.actor_employee_id))];
  const actors = await prisma.employees.findMany({
    where: { id: { in: actorIds } },
    select: { id: true, display_name: true, full_name: true, first_name: true, last_name: true, employee_code: true },
  });
  const names = new Map(actors.map((actor) => [actor.id, displayName(actor)]));

  const byRequest = new Map<string, LeaveApprover[]>();
  for (const decision of decisions) {
    const list = byRequest.get(decision.leave_request_id) ?? [];
    if (list.length >= CACHE_LIMIT) continue;
    list.push({
      id: decision.actor_employee_id,
      name: names.get(decision.actor_employee_id) ?? '—',
      action: decision.action,
      at: new Date(decision.created_at).toISOString(),
    });
    byRequest.set(decision.leave_request_id, list);
  }

  return rows.map((row) => ({ ...row, approvers: byRequest.get(row.id) ?? [] }));
}
