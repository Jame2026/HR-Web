import { prisma } from '../config/database.js';
export class EmployeeShiftService {
  getLatestAssignment(employeeId: string) {
    return prisma.shift_assignments.findFirst({ where: { employee_id: employeeId, deleted_at: null }, select: { shift_id: true } });
  }
}
export const employeeShiftService = new EmployeeShiftService();
