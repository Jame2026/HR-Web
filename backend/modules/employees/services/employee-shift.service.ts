import { prisma } from '../../../config/database.js';
export class EmployeeShiftService {
  async getLatestAssignment(employeeId: string) {
    const assignment = await prisma.shift_assignments.findFirst({
      where: { employee_id: employeeId, deleted_at: null, shifts: { deleted_at: null } },
      select: { shift_id: true, shifts: { select: { id: true, name: true, start_time: true, end_time: true, shift_date: true } } },
    });
    let shift = assignment?.shifts ?? null;
    let shiftId = assignment?.shift_id ?? null;
    if (!shift) {
      const attendance = await prisma.attendance_records.findFirst({
        where: { employee_id: employeeId, deleted_at: null, shift_id: { not: null }, shifts: { deleted_at: null } },
        orderBy: { date: 'desc' },
        select: { shift_id: true, shifts: { select: { id: true, name: true, start_time: true, end_time: true, shift_date: true } } },
      });
      shift = attendance?.shifts ?? null;
      shiftId = attendance?.shift_id ?? null;
    }
    const time = (value: Date | null) => value?.toISOString().slice(11, 19) ?? null;
    return {
      shift_id: shiftId,
      shift: shift ? { ...shift, start_time: time(shift.start_time), end_time: time(shift.end_time) } : null,
    };
  }
}
export const employeeShiftService = new EmployeeShiftService();
