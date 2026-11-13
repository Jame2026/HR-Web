import { prisma } from '../../../config/database.js';
import { logger } from '../../../config/logger.js';
import { telegramService } from '../../notifications/index.js';
import { z } from 'zod';

type DecisionAction = 'endorse' | 'approve' | 'reject';

function employeeName(employee: { first_name?: string | null; last_name?: string | null; display_name?: string | null; full_name?: string | null } | null | undefined): string {
  if (!employee) return '—';
  return (employee.display_name || employee.full_name || `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || '—').trim();
}

async function resolveUserIdsForEmployee(employeeId: string): Promise<string[]> {
  const employee = await prisma.employees.findFirst({
    where: { id: employeeId, deleted_at: null },
    select: { id: true, email: true },
  });
  if (!employee) return [];
  const rows = await prisma.user_role_assignments.findMany({
    where: {
      deleted_at: null,
      OR: [
        { user_id: employee.id },
        ...(employee.email ? [{ email: { equals: employee.email, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { user_id: true },
  });
  return rows.map((row) => row.user_id).filter((id): id is string => Boolean(id));
}

async function resolveHrReviewerUserIds(): Promise<string[]> {
  const setting = await prisma.system_settings.findUnique({ where: { key: 'leave_hr_reviewer_ids' }, select: { value: true } });
  let parsed: unknown = [];
  try { parsed = JSON.parse(setting?.value || '[]'); } catch { parsed = (setting?.value || '').split(','); }
  const ids = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string').map((id) => id.trim()).filter(Boolean) : [];
  if (!ids.length) return [];
  const uuidIds = ids.filter((id) => z.uuid().safeParse(id).success);
  const employees = await prisma.employees.findMany({
    where: { deleted_at: null, OR: [...(uuidIds.length ? [{ id: { in: uuidIds } }] : []), { employee_code: { in: ids } }] },
    select: { id: true },
  });
  const userIds = new Set<string>();
  for (const employee of employees) {
    for (const uid of await resolveUserIdsForEmployee(employee.id)) userIds.add(uid);
  }
  return [...userIds];
}

async function insertNotification(input: { recipientUserId: string | null; title: string; message: string; type: string; entityId: string; branchId?: string | null }) {
  try {
    await prisma.notifications.create({
      data: {
        recipient_user_id: input.recipientUserId,
        title: input.title,
        message: input.message,
        type: input.type,
        source: 'leave',
        entity_id: input.entityId,
        branch_id: input.branchId || null,
      },
    });
  } catch (err: any) {
    logger.warn('[LeaveDecision] Failed to insert notification:', err?.message || err);
  }
}

type NotificationContext = {
  input: { action: DecisionAction; note: string };
  leave: { id: string; employees: { branch_id: string | null } };
  requesterUserIds: string[]; requesterName: string; actorName: string; actorRole: string; duration: string;
};

async function notifyEndorsement({ leave, requesterUserIds, requesterName, actorName, actorRole, duration }: NotificationContext) {
  const title = 'Leave Endorsed — Final Approval Pending';
  const message = `${actorName} (${actorRole}) endorsed the ${duration} leave request of ${requesterName}. It now awaits final approval.`;
  for (const uid of requesterUserIds) await insertNotification({ recipientUserId: uid, title, message, type: 'info', entityId: leave.id, branchId: leave.employees.branch_id });
  for (const uid of await resolveHrReviewerUserIds()) {
    if (!requesterUserIds.includes(uid)) {
      await insertNotification({ recipientUserId: uid, title: 'Final HR Approval Required (CC)', message: `${requesterName}'s leave (${duration}) was endorsed by ${actorName}. Final approval is required.`, type: 'action_required', entityId: leave.id, branchId: leave.employees.branch_id });
    }
  }
  await telegramService.sendNotification(`✅ <b>Leave Endorsed</b>\n${actorName} (${actorRole}) endorsed ${requesterName}'s leave (${duration}). Awaiting final approval.`);
}

async function notifyFinalDecision({ input, leave, requesterUserIds, requesterName, actorName, actorRole, duration }: NotificationContext) {
  const approved = input.action === 'approve';
  const title = approved ? 'Leave Approved' : 'Leave Rejected';
  const reason = input.note ? ` Reason: ${input.note}` : '';
  const telegramReason = input.note ? `\nReason: ${input.note}` : '';
  const message = approved
    ? `Your ${duration} leave request was approved by ${actorName} (${actorRole}).`
    : `Your ${duration} leave request was rejected by ${actorName} (${actorRole}).${reason}`;
  for (const uid of requesterUserIds) await insertNotification({ recipientUserId: uid, title, message, type: approved ? 'success' : 'warning', entityId: leave.id, branchId: leave.employees.branch_id });
  await telegramService.sendNotification(
    approved
      ? `✅ <b>Leave Approved</b>\n${requesterName}'s leave (${duration}) was approved by ${actorName} (${actorRole}).`
      : `❌ <b>Leave Rejected</b>\n${requesterName}'s leave (${duration}) was rejected by ${actorName} (${actorRole}).${telegramReason}`,
  );
}

/**
 * Post-decision side effects: audit trail, in-app notifications, and a
 * Telegram channel message. Best-effort — never throws back into the request.
 */
export async function recordLeaveDecisionSideEffects(input: {
  leaveId: string;
  action: DecisionAction;
  actorEmployeeId: string;
  note: string;
}) {
  try {
    const leave = await prisma.leave_requests.findFirst({
      where: { id: input.leaveId, deleted_at: null },
      select: {
        id: true, status: true, days: true, leave_type: true,
        start_date: true, end_date: true, employee_id: true,
        employees: { select: { first_name: true, last_name: true, display_name: true, full_name: true, role: true, branch_id: true } },
      },
    });
    const actor = await prisma.employees.findFirst({
      where: { id: input.actorEmployeeId, deleted_at: null },
      select: { first_name: true, last_name: true, display_name: true, full_name: true, role: true },
    });
    if (!leave || !actor) return;

    const requesterName = employeeName(leave.employees);
    const actorName = employeeName(actor);
    const actorRole = actor.role || 'Officer';
    const duration = `${leave.days} day(s)`;
    const auditAction = { reject: 'rejected', approve: 'approved', endorse: 'updated' } as const;
    let description: string;
    if (input.action === 'endorse') {
      description = `${actorName} endorsed the leave request of ${requesterName} (${duration}); forwarded to the next approval stage`;
    } else if (input.action === 'approve') {
      description = `${actorName} approved the leave request of ${requesterName} (${duration})`;
    } else {
      const reason = input.note ? `: ${input.note}` : '';
      description = `${actorName} rejected the leave request of ${requesterName} (${duration})${reason}`;
    }

    await prisma.audit_logs.create({
      data: {
        module: 'leave',
        action: auditAction[input.action],
        entity_type: 'leave_request',
        entity_id: leave.id,
        actor_name: actorName,
        actor_role: actorRole,
        description,
        metadata: { note: input.note, status: leave.status, step_action: input.action },
        branch_id: leave.employees.branch_id || null,
      },
    });

    const requesterUserIds = await resolveUserIdsForEmployee(leave.employee_id);
    const context = { input, leave, requesterUserIds, requesterName, actorName, actorRole, duration };
    if (input.action === 'endorse') await notifyEndorsement(context);
    else await notifyFinalDecision(context);
  } catch (err: any) {
    logger.warn('[LeaveDecision] Side effects failed:', err?.message || err);
  }
}
