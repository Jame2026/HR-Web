import { prisma } from '../../../config/database.js';
import { employeeScopeWhere, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { activePeriods, activeRosters } from './schedule-template-assignments.service.js';
import { findJsonEmployeePeriod } from './schedule-template-json-periods.js';
import { exemptStoredRow } from './attendance-reason-policy.js';
import { reconcileOpenTodayRecordWithOutsideWork } from './self-attendance-context.js';
import {
  isActiveTemplate,
  uniqueEmployeeIds,
  type ScheduleTemplateLike,
  type Tx,
} from './schedule-template-conflicts.js';

const SETTING_KEY = 'schedule_templates';

const day0 = (value: string) => new Date(`${value}T00:00:00.000Z`);
const time = (value: Date | null) => (value ? value.toISOString().slice(11, 19) : null);
const day = (value: Date) => value.toISOString().slice(0, 10);

export function configuredTemplates(value: string | null | undefined): ScheduleTemplateLike[] {
  try {
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { 
    return [];
  }
}

export interface TemplateSnapshot {
  configured: ScheduleTemplateLike[];
  legacy: ScheduleTemplateLike[];
}

export async function loadSnapshot(
  tx: Tx,
  options: { activeOnly?: boolean } = {},
): Promise<TemplateSnapshot> {
  const setting = await tx.system_settings.findUnique({ where: { key: SETTING_KEY }, select: { value: true } });
  const configured = configuredTemplates(setting?.value);
  const rows = await tx.schedule_templates.findMany({
    where: options.activeOnly ? { deleted_at: null, status: { not: 'Disabled' } } : { deleted_at: null },
    select: { id: true, title: true, status: true },
  });
  const rosters = await activeRosters(tx, rows.map((row) => row.id));
  const legacy = rows
    .filter((row) => !configured.some((template) => template?.id === row.id))
    .map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      assigned_employee_ids: rosters.get(row.id) ?? [],
    }));
  return { configured, legacy };
}

export async function listTemplates() {
  const rows = await prisma.schedule_templates.findMany({ where: { deleted_at: null } });
  const periods = await activePeriods(prisma, rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    schedule_template_assignments: periods.get(row.id) ?? [],
  }));
}

export async function listTemplateNames() {
  const [setting, rows] = await Promise.all([
    prisma.system_settings.findUnique({ where: { key: SETTING_KEY }, select: { value: true } }),
    prisma.schedule_templates.findMany({ where: { deleted_at: null }, select: { id: true, title: true, status: true }, orderBy: { title: 'asc' } }),
  ]);
  const configured = configuredTemplates(setting?.value).filter((item) =>
    item && typeof item.id === 'string' && typeof item.title === 'string' && isActiveTemplate(item),
  );
  const configuredIds = new Set(configured.map((item) => item.id));
  const legacy = rows.filter((row) => row.status !== 'Disabled' && !configuredIds.has(row.id)).map(({ id, title }) => ({ id, title }));
  return [...configured.map(({ id, title }) => ({ id, title: title as string })), ...legacy]
    .sort((a, b) => a.title.localeCompare(b.title));
}

export async function listAssignments() {
  const rows = await prisma.schedule_template_assignments.findMany({
    where: { is_active: true, deleted_at: null },
    select: { id: true, template_id: true, employee_id: true, effective_from: true, effective_to: true, created_at: true },
    orderBy: { effective_from: 'asc' },
  });
  return rows.map((row) => ({
    ...row,
    effective_from: day(row.effective_from),
    effective_to: row.effective_to ? day(row.effective_to) : null,
  }));
}

export function findScheduleEmployee(employeeId: string) {
  return prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { id: true, branch_id: true } });
}

export async function getEmployeeTemplateAssignment(employeeId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await prisma.$queryRaw<Array<{ template_id: string; effective_from: Date | string; effective_to: Date | string | null }>>`
    SELECT template_id, effective_from, effective_to
    FROM public.schedule_template_assignments
    WHERE employee_id = ${employeeId}::uuid
      AND is_active = true
      AND deleted_at IS NULL
      AND effective_from <= ${today}::date
      AND (effective_to IS NULL OR effective_to >= ${today}::date)
    ORDER BY effective_from DESC
    LIMIT 1
  `;
  if (rows.length > 0) {
    const row = rows[0];
    const from = row.effective_from instanceof Date ? row.effective_from.toISOString().slice(0, 10) : String(row.effective_from).slice(0, 10);
    const to = row.effective_to
      ? (row.effective_to instanceof Date ? row.effective_to.toISOString().slice(0, 10) : String(row.effective_to).slice(0, 10))
      : null;
    return { schedule_template_id: row.template_id, effective_from: from, effective_to: to };
  }
  const snapshot = await loadSnapshot(prisma, { activeOnly: true });
  const jsonPeriod = findJsonEmployeePeriod(snapshot.configured, employeeId, today);
  if (jsonPeriod) return jsonPeriod;
  const assigned = [...snapshot.configured, ...snapshot.legacy]
    .filter(isActiveTemplate)
    .find((template) => uniqueEmployeeIds(template.assigned_employee_ids).includes(employeeId));
  return {
    schedule_template_id: assigned?.id ? String(assigned.id) : null,
    effective_from: null,
    effective_to: null,
  };
}

export async function getEmployeeTemplateId(employeeId: string) {
  return (await getEmployeeTemplateAssignment(employeeId)).schedule_template_id;
}

export function findTemplate(id: string) {
  return prisma.schedule_templates.findFirst({ where: { id, deleted_at: null }, select: { id: true, title: true, status: true } });
}

export function findEmployees(ids: string[]) {
  return prisma.employees.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { branch_id: true } });
}

export function findShiftForSchedule(id: string) {
  return prisma.shifts.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true } });
}

export async function countForeignAssignments(templateId: string, branchId: string) {
  const rosters = await activeRosters(prisma, [templateId]);
  const employeeIds = rosters.get(templateId) ?? [];
  if (employeeIds.length === 0) return 0;
  return prisma.employees.count({
    where: { id: { in: employeeIds }, OR: [{ branch_id: { not: branchId } }, { branch_id: null }] },
  });
}

export async function getScheduleMatrix(access: ModuleAccess, year: number, month: number) {
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(year, month, 0));
  const employees = await prisma.employees.findMany({
    where: { deleted_at: null, ...employeeScopeWhere(access) },
    select: { id: true, first_name: true, last_name: true, employee_code: true, biometric_user_id: true, role: true, department: true, avatar_url: true, branch_id: true, status: true, employment_type: true, contract_type: true, default_work_location_id: true, branches: { select: { name: true } } },
    orderBy: { first_name: 'asc' },
  });
  const employeeIds = employees.map((employee) => employee.id);
  const branchFilter = access.global || !access.branchId ? {} : { OR: [{ branch_id: access.branchId }, { branch_id: null }] };
  const assignmentRows = await prisma.schedule_template_assignments.findMany({
    where: {
      is_active: true,
      deleted_at: null,
      employee_id: { in: employeeIds },
      effective_from: { lte: to },
      OR: [{ effective_to: null }, { effective_to: { gte: from } }],
      schedule_templates: { deleted_at: null, status: { not: 'Disabled' } },
    },
    select: { template_id: true, employee_id: true, effective_from: true, effective_to: true },
    orderBy: { effective_from: 'asc' },
  });
  const templateAssignments = assignmentRows.map((row) => ({
    id: `${row.template_id}:${row.employee_id}:${day(row.effective_from)}`,
    employee_id: row.employee_id,
    template_id: row.template_id,
    effective_from: day(row.effective_from),
    effective_to: row.effective_to ? day(row.effective_to) : null,
  }));

  const [attendance, shifts, shiftAssignments, scheduleOverrides] = await Promise.all([
    prisma.attendance_records.findMany({ where: { employee_id: { in: employeeIds }, date: { gte: from, lte: to }, deleted_at: null }, select: { id: true, employee_id: true, date: true, clock_in: true, clock_out: true, status: true, hours_worked: true } }),
    prisma.shifts.findMany({ where: { deleted_at: null, ...branchFilter }, select: { id: true, name: true, code: true, start_time: true, end_time: true, color: true, department: true, branch_id: true, notes: true, is_overnight: true, shift_date: true }, orderBy: { name: 'asc' } }),
    prisma.shift_assignments.findMany({ where: { employee_id: { in: employeeIds }, deleted_at: null }, select: { id: true, shift_id: true, employee_id: true, status: true } }),
    prisma.attendance_schedule_overrides.findMany({
      where: { employee_id: { in: employeeIds }, date: { gte: from, lte: to } },
      select: { employee_id: true, date: true, state: true, shift_id: true, shift: { select: { deleted_at: true } } },
    }),
  ]);
  return {
    employees,
    attendance: attendance.map((row) => ({ ...row, date: day(row.date), clock_in: time(row.clock_in), clock_out: time(row.clock_out), hours_worked: row.hours_worked == null ? null : Number(row.hours_worked) })),
    shifts: shifts.map((row) => ({ ...row, start_time: time(row.start_time), end_time: time(row.end_time), shift_date: day(row.shift_date) })),
    shiftAssignments,
    templateAssignments,
    scheduleOverrides: scheduleOverrides
      .filter((row) => row.state === 'off' || (row.shift_id && row.shift && !row.shift.deleted_at))
      .map(({ employee_id, date, state, shift_id }) => ({ employee_id, date: day(date), state, shift_id })),
  };
}

export async function findMyRecords(employeeId: string, from?: string, to?: string) {
  const [employee, rows] = await Promise.all([
    prisma.employees.findUnique({ where: { id: employeeId }, select: { attendance_late_exempt: true } }),
    prisma.attendance_records.findMany({
      where: { employee_id: employeeId, deleted_at: null, ...(from || to ? { date: { ...(from ? { gte: day0(from) } : {}), ...(to ? { lte: day0(to) } : {}) } } : {}) },
      orderBy: { date: 'desc' }, take: 1000,
    }),
  ]);
  const reconciled = await reconcileOpenTodayRecordWithOutsideWork(employeeId, rows);
  return reconciled.map((row) => exemptStoredRow(row, employee?.attendance_late_exempt === true));
}

export function findMyShifts(employeeId: string) {
  return prisma.shift_assignments.findMany({ where: { employee_id: employeeId, deleted_at: null }, select: { id: true, shifts: { select: { id: true, start_time: true, end_time: true, shift_date: true, name: true } } } });
}
