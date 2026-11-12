import { prisma } from '../../../config/database.js';

export class ShiftService {
  findEmployee(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true } });
  }
  findShifts(ids: string[]) {
    return prisma.shifts.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true, branch_id: true, capacity: true } });
  }
  async list(branchId: string | null, where: Record<string, unknown>, master: boolean, includeDeleted: boolean) {
    const shifts = await prisma.shifts.findMany({
      where: { ...(includeDeleted ? {} : { deleted_at: null }), branch_id: branchId, ...where },
      orderBy: master ? [{ name: 'asc' }] : [{ shift_date: 'asc' }, { start_time: 'asc' }],
      include: { branches: { select: { name: true, location: true } } },
    });
    const assignments = await prisma.shift_assignments.findMany({
      where: { ...(includeDeleted ? {} : { deleted_at: null }), shift_id: { in: shifts.map((shift) => shift.id) } },
      include: { employees: { select: { first_name: true, last_name: true, display_name: true, full_name: true, role: true, department: true, avatar_url: true, branch_id: true, branches: { select: { name: true } } } } },
    });
    return { shifts, assignments };
  }
  create(data: Record<string, unknown>) { return prisma.shifts.create({ data: data as never }); }
  deleteMany(ids: string[]) { return prisma.shifts.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: new Date() } }); }
  update(id: string, data: Record<string, unknown>) { return prisma.shifts.update({ where: { id }, data: data as never }); }
  async copyWeek(shifts: Array<{ sourceId: string; data: Record<string, unknown> }>, assignments: Array<{ shift_id: string; employee_id: string }>) {
    return prisma.$transaction(async (tx) => {
      const map = new Map<string, string>();
      const created = [];
      for (const { sourceId, data } of shifts) {
        const row = await tx.shifts.create({ data: data as never });
        map.set(sourceId, row.id);
        created.push(row);
      }
      const copies = assignments.map((assignment) => ({ shift_id: map.get(assignment.shift_id)!, employee_id: assignment.employee_id, status: 'scheduled' }));
      if (copies.length) await tx.shift_assignments.createMany({ data: copies });
      return created;
    });
  }
  findAssignment(id: string) {
    return prisma.shift_assignments.findFirst({ where: { id, deleted_at: null }, select: { id: true, shifts: { select: { branch_id: true } } } });
  }
  deleteAssignment(id: string) { return prisma.shift_assignments.update({ where: { id }, data: { deleted_at: new Date() } }); }
  findEmployees(ids: string[]) {
    return prisma.employees.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true, branch_id: true } });
  }
  setEmployeeAssignment(employeeId: string, shiftId: string | null) {
    return prisma.$transaction(async (tx) => {
      await tx.shift_assignments.updateMany({ where: { employee_id: employeeId, deleted_at: null }, data: { deleted_at: new Date() } });
      return shiftId ? tx.shift_assignments.create({ data: { employee_id: employeeId, shift_id: shiftId, status: 'scheduled' } }) : null;
    });
  }
  findShiftAssignments(shiftId: string) {
    return prisma.shift_assignments.findMany({ where: { shift_id: shiftId, deleted_at: null }, select: { employee_id: true } });
  }
  addAssignments(ids: string[], shiftId: string) {
    return prisma.shift_assignments.createMany({ data: ids.map((employee_id) => ({ shift_id: shiftId, employee_id, status: 'scheduled' })) });
  }
  async addUpToCapacity(shiftId: string, capacity: number, requestedIds: string[]) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.shift_assignments.findMany({ where: { shift_id: shiftId, deleted_at: null }, select: { employee_id: true } });
      const already = new Set(existing.map((row) => row.employee_id));
      const ids = requestedIds.filter((employeeId) => !already.has(employeeId)).slice(0, Math.max(0, capacity - existing.length));
      if (!ids.length) return { count: 0 };
      return tx.shift_assignments.createMany({ data: ids.map((employee_id) => ({ shift_id: shiftId, employee_id, status: 'scheduled' })) });
    });
  }
}

export const shiftService = new ShiftService();
