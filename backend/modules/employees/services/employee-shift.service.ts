import { prisma } from '../../../config/database.js';
import { loadSnapshot } from '../../attendance/services/schedule-template-queries.js';
import { isActiveTemplate, uniqueEmployeeIds } from '../../attendance/services/schedule-template-conflicts.js';
import {
  buildTemplateFallbackShift,
  loadTemplateShiftSource,
  resolveShiftForTemplate,
} from '../../attendance/services/schedule-template-shift.js';

export class EmployeeShiftService {
  async getLatestAssignment(employeeId: string) {
    let shift: { id: string; name: string; start_time: Date | null; end_time: Date | null; shift_date: Date | null } | null = null;
    let shiftId: string | null = null;

    const snapshot = await loadSnapshot(prisma, { activeOnly: true });
    const assignedTemplate = [...snapshot.configured, ...snapshot.legacy]
      .filter(isActiveTemplate)
      .find((template) => uniqueEmployeeIds(template.assigned_employee_ids).includes(employeeId));
    const time = (value: Date | null) => value?.toISOString().slice(11, 19) ?? null;

    if (assignedTemplate) {
      const source = await loadTemplateShiftSource(prisma, assignedTemplate);
      const matched = await resolveShiftForTemplate(prisma, source);
      if (matched) {
        return {
          shift_id: matched.id,
          shift: {
            id: matched.id,
            name: matched.name,
            start_time: time(matched.start_time),
            end_time: time(matched.end_time),
            shift_date: matched.shift_date,
          },
        };
      }
      const fallback = buildTemplateFallbackShift(source);
      if (fallback) {
        return { shift_id: null, shift: fallback };
      }
    }

    if (!shift) {
      const assignment = await prisma.shift_assignments.findFirst({
        where: { employee_id: employeeId, deleted_at: null, shifts: { deleted_at: null } },
        select: { shift_id: true, shifts: { select: { id: true, name: true, start_time: true, end_time: true, shift_date: true } } },
      });
      shift = assignment?.shifts ?? null;
      shiftId = assignment?.shift_id ?? null;
    }
    if (!shift) {
      const attendance = await prisma.attendance_records.findFirst({
        where: { employee_id: employeeId, deleted_at: null, shift_id: { not: null }, shifts: { deleted_at: null } },
        orderBy: { date: 'desc' },
        select: { shift_id: true, shifts: { select: { id: true, name: true, start_time: true, end_time: true, shift_date: true } } },
      });
      shift = attendance?.shifts ?? null;
      shiftId = attendance?.shift_id ?? null;
    }
    return {
      shift_id: shiftId,
      shift: shift ? { ...shift, start_time: time(shift.start_time), end_time: time(shift.end_time) } : null,
    };
  }
}
export const employeeShiftService = new EmployeeShiftService();
