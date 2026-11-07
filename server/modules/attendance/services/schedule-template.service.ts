import { prisma } from '../../../config/database.js';
import { employeeScopeWhere, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';

const day0 = (value: string) => new Date(`${value}T00:00:00.000Z`);
const time = (value: Date | null) => (value ? value.toISOString().slice(11, 19) : null);
const day = (value: Date) => value.toISOString().slice(0, 10);

export class ScheduleTemplateService {
  getSetting(key: string) {
    return prisma.system_settings.findUnique({ where: { key }, select: { value: true, updated_at: true } });
  }
  saveSetting(key: string, value: string) {
    return prisma.system_settings.upsert({ where: { key }, create: { key, value, type: 'json' }, update: { value, updated_at: new Date() } });
  }
  listTemplates() {
    return prisma.schedule_templates.findMany({ where: { deleted_at: null }, include: { schedule_template_assignments: { select: { employee_id: true } } } });
  }
  listAssignments() {
    return prisma.schedule_template_assignments.findMany({ select: { id: true, template_id: true, employee_id: true, created_at: true } });
  }
  findTemplate(id: string) {
    return prisma.schedule_templates.findFirst({ where: { id, deleted_at: null }, select: { id: true } });
  }
  findEmployees(ids: string[]) {
    return prisma.employees.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { branch_id: true } });
  }
  countForeignAssignments(templateId: string, branchId: string) {
    return prisma.schedule_template_assignments.count({ where: { template_id: templateId, employees: { OR: [{ branch_id: { not: branchId } }, { branch_id: null }] } } });
  }
  replaceAssignments(templateId: string, employeeIds: string[]) {
    return prisma.$transaction([
      prisma.schedule_template_assignments.deleteMany({ where: { template_id: templateId } }),
      prisma.schedule_template_assignments.createMany({ data: employeeIds.map((employee_id) => ({ template_id: templateId, employee_id })) }),
    ]);
  }
  deleteTemplate(templateId: string) {
    return prisma.$transaction([
      prisma.schedule_templates.update({ where: { id: templateId }, data: { deleted_at: new Date() } }),
      prisma.schedule_template_assignments.deleteMany({ where: { template_id: templateId } }),
    ]);
  }

  async getScheduleMatrix(access: ModuleAccess, year: number, month: number) {
    const from = new Date(Date.UTC(year, month - 1, 1));
    const to = new Date(Date.UTC(year, month, 0));
    const employees = await prisma.employees.findMany({
      where: { deleted_at: null, ...employeeScopeWhere(access) },
      select: { id: true, first_name: true, last_name: true, employee_code: true, biometric_user_id: true, role: true, department: true, avatar_url: true, branch_id: true, status: true, employment_type: true, contract_type: true, default_work_location_id: true, branches: { select: { name: true } } },
      orderBy: { first_name: 'asc' },
    });
    const employeeIds = employees.map((employee) => employee.id);
    const branchFilter = access.global || !access.branchId ? {} : { OR: [{ branch_id: access.branchId }, { branch_id: null }] };
    const [attendance, shifts, shiftAssignments, templateAssignments] = await Promise.all([
      prisma.attendance_records.findMany({ where: { employee_id: { in: employeeIds }, date: { gte: from, lte: to }, deleted_at: null }, select: { id: true, employee_id: true, date: true, clock_in: true, clock_out: true, status: true, hours_worked: true } }),
      prisma.shifts.findMany({ where: { deleted_at: null, ...branchFilter }, select: { id: true, name: true, code: true, start_time: true, end_time: true, color: true, department: true, branch_id: true, notes: true, is_overnight: true, shift_date: true }, orderBy: { name: 'asc' } }),
      prisma.shift_assignments.findMany({ where: { employee_id: { in: employeeIds }, deleted_at: null }, select: { id: true, shift_id: true, employee_id: true, status: true } }),
      prisma.schedule_template_assignments.findMany({ where: { employee_id: { in: employeeIds } }, select: { id: true, template_id: true, employee_id: true } }),
    ]);
    return {
      employees,
      attendance: attendance.map((row) => ({ ...row, date: day(row.date), clock_in: time(row.clock_in), clock_out: time(row.clock_out), hours_worked: row.hours_worked == null ? null : Number(row.hours_worked) })),
      shifts: shifts.map((row) => ({ ...row, start_time: time(row.start_time), end_time: time(row.end_time), shift_date: day(row.shift_date) })),
      shiftAssignments,
      templateAssignments,
    };
  }
  findMyRecords(employeeId: string, from?: string, to?: string) {
    return prisma.attendance_records.findMany({
      where: { employee_id: employeeId, deleted_at: null, ...(from || to ? { date: { ...(from ? { gte: day0(from) } : {}), ...(to ? { lte: day0(to) } : {}) } } : {}) },
      orderBy: { date: 'desc' }, take: 1000,
    });
  }
  findMyShifts(employeeId: string) {
    return prisma.shift_assignments.findMany({ where: { employee_id: employeeId, deleted_at: null }, select: { id: true, shifts: { select: { id: true, start_time: true, end_time: true, shift_date: true, name: true } } } });
  }
}

export const scheduleTemplateService = new ScheduleTemplateService();
