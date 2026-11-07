import { prisma } from '../../../config/database.js';
import { notificationService } from '../../../services/notification.service.js';

export interface AttendanceEventInput {
  employeeId: string; employeeName: string; type: 'in' | 'out'; isException: boolean; exceptionMinutes?: number;
}

export class AttendanceNotificationService {
  async notify(input: AttendanceEventInput) {
    const [settings, employee] = await Promise.all([
      prisma.system_settings.findMany({ where: { key: { in: ['attendance_notify_scope', 'telegram_notify_enabled'] } }, select: { key: true, value: true } }),
      prisma.employees.findFirst({ where: { id: input.employeeId }, select: { branch_id: true } }),
    ]);
    const values = Object.fromEntries(settings.map((row) => [row.key, row.value]));
    const wantsInApp = values.attendance_notify_scope === 'all' || input.isException;
    const telegramEnabled = values.telegram_notify_enabled === 'true' && input.isException;
    if (!wantsInApp) return { telegramEnabled };

    const roles = await prisma.app_roles.findMany({ where: { attendance_notify: true }, select: { id: true } });
    const assignments = roles.length ? await prisma.user_role_assignments.findMany({
      where: { role_id: { in: roles.map((role) => role.id) }, deleted_at: null, user_id: { not: null } },
      select: { user_id: true },
    }) : [];
    const recipientIds = [...new Set(assignments.map((assignment) => assignment.user_id).filter((id): id is string => Boolean(id)))];
    const action = input.type === 'in' ? 'checked in' : 'checked out';
    const exceptionNote = input.isException && input.exceptionMinutes
      ? input.type === 'in' ? ` (${input.exceptionMinutes} min late)` : ` (${input.exceptionMinutes} min early)`
      : '';
    const title = input.type === 'in' ? 'Employee checked in' : 'Employee checked out';
    const message = `${input.employeeName} ${action}${exceptionNote}.`;
    await Promise.all(recipientIds.map((recipient) => notificationService.create({
      title, message, type: input.isException ? 'warning' : 'info', source: 'attendance',
      entity_id: input.employeeId, recipient_user_id: recipient, branch_id: employee?.branch_id ?? null,
    })));
    return { telegramEnabled };
  }
}

export const attendanceNotificationService = new AttendanceNotificationService();
