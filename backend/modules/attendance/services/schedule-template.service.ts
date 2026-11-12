import { prisma } from '../../../config/database.js';
import { employeeScopeWhere, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { NotFoundError } from '../../../utils/http-error.js';
import type { Prisma } from '@prisma/client';

const day0 = (value: string) => new Date(`${value}T00:00:00.000Z`);
const time = (value: Date | null) => (value ? value.toISOString().slice(11, 19) : null);
const day = (value: Date) => value.toISOString().slice(0, 10);

function configuredTemplates(value: string | null | undefined): any[] {
  try {
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { /* Use legacy relational assignments if the setting is malformed. */
    return [];
  }
}

async function legacyTemplate(tx: Prisma.TransactionClient, templateId: string | null, selected: unknown): Promise<string | null> {
  if (!templateId || selected) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(templateId)) throw new NotFoundError('Working schedule not found');
  const legacy = await tx.schedule_templates.findFirst({ where: { id: templateId, deleted_at: null, status: { not: 'Disabled' } }, select: { id: true } });
  if (!legacy) throw new NotFoundError('Working schedule not found');
  return legacy.id;
}

function assignConfiguredTemplate(templates: any[], selected: unknown, employeeId: string): boolean {
  let changed = false;
  for (const template of templates) {
    const ids: string[] = Array.isArray(template?.assigned_employee_ids) ? template.assigned_employee_ids : [];
    const nextIds = ids.filter((id) => id !== employeeId);
    if (template === selected) nextIds.push(employeeId);
    if (nextIds.length !== ids.length || nextIds.some((id, index) => id !== ids[index])) {
      template.assigned_employee_ids = nextIds;
      template.total_employee = nextIds.length;
      changed = true;
    }
  }
  return changed;
}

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
  async listTemplateNames() {
    const [setting, rows] = await Promise.all([
      prisma.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } }),
      prisma.schedule_templates.findMany({ where: { deleted_at: null }, select: { id: true, title: true, status: true }, orderBy: { title: 'asc' } }),
    ]);
    let configured: Array<{ id: string; title: string; status?: string }> = [];
    try {
      const value = setting?.value ? JSON.parse(setting.value) : [];
      if (Array.isArray(value)) configured = value.filter((item) =>
        item && typeof item.id === 'string' && typeof item.title === 'string' && item.status !== 'Disabled',
      );
    } catch { /* Ignore malformed setting data and use database templates. */ }
    const configuredIds = new Set(configured.map((item) => item.id));
    const legacy = rows.filter((row) => row.status !== 'Disabled' && !configuredIds.has(row.id)).map(({ id, title }) => ({ id, title }));
    return [...configured.map(({ id, title }) => ({ id, title })), ...legacy].sort((a, b) => a.title.localeCompare(b.title));
  }
  listAssignments() {
    return prisma.schedule_template_assignments.findMany({ select: { id: true, template_id: true, employee_id: true, created_at: true } });
  }
  findScheduleEmployee(employeeId: string) {
    return prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true } });
  }
  async getEmployeeTemplateId(employeeId: string) {
    const setting = await prisma.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
    try {
      const templates = setting?.value ? JSON.parse(setting.value) : [];
      if (Array.isArray(templates)) {
        const assigned = templates.find((template) => Array.isArray(template?.assigned_employee_ids) && template.assigned_employee_ids.includes(employeeId));
        if (assigned?.id) return String(assigned.id);
      }
    } catch { /* Fall back to legacy relational assignments. */ }
    const assignment = await prisma.schedule_template_assignments.findFirst({ where: { employee_id: employeeId }, select: { template_id: true } });
    return assignment?.template_id ?? null;
  }
  setEmployeeTemplate(employeeId: string, templateId: string | null) {
    return prisma.$transaction(async (tx) => {
      const employee = await tx.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      const setting = await tx.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
      const templates = configuredTemplates(setting?.value);
      const selected = templateId ? templates.find((template) => template?.id === templateId && template?.status !== 'Disabled') : null;
      const legacyTemplateId = await legacyTemplate(tx, templateId, selected);
      const settingChanged = assignConfiguredTemplate(templates, selected, employeeId);
      if (settingChanged && setting) {
        await tx.system_settings.update({ where: { key: 'schedule_templates' }, data: { value: JSON.stringify(templates), updated_at: new Date() } });
      }
      await tx.schedule_template_assignments.deleteMany({ where: { employee_id: employeeId } });
      if (legacyTemplateId) await tx.schedule_template_assignments.create({ data: { template_id: legacyTemplateId, employee_id: employeeId } });
      return { employee_id: employeeId, schedule_template_id: templateId };
    });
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
