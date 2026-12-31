import { loadScheduleOverrides } from './daily-overrides.js';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { AppError } from '../../../utils/http-error.js';
import {
  dayTimes, hhmm, settingsFromRows, siteSchedule, templatesForDate, WORK_SCHEDULE_KEYS, zonedParts,
  type DayContext, type ShiftRow, type TemplateRow,
} from './web-attendance-rules.js';
import { applyCompletedOutsideCheckoutToRow, pickCompletedOutsideWorkForDay } from './outside-checkout-rules.js';

const placeSelect = {
  name: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true,
  break_start_time: true, break_end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, is_four_punch_enabled: true,
} as const;

export const day0 = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);

export async function loadTemplates(db: Prisma.TransactionClient): Promise<TemplateRow[]> {
  const setting = await db.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
  if (setting?.value) {
    try {
      const parsed = JSON.parse(setting.value);
      if (Array.isArray(parsed) && parsed.length) return parsed as TemplateRow[];
    } catch { /* fall back to the table */ }
  }
  const rows = await db.schedule_templates.findMany({ where: { deleted_at: null }, include: { schedule_template_assignments: { select: { employee_id: true, is_active: true, deleted_at: true, effective_from: true, effective_to: true } } } });
  return rows.map((row) => ({
    status: row.status === 'Disabled' ? 'Disabled' : 'Active',
    assigned_employee_ids: row.schedule_template_assignments.map((a) => a.employee_id),
    assignment_periods: row.schedule_template_assignments.filter((a) => a.is_active && !a.deleted_at).map((a) => ({
      employee_id: a.employee_id,
      effective_from: a.effective_from.toISOString().slice(0, 10),
      effective_to: a.effective_to?.toISOString().slice(0, 10) ?? null,
    })),
    days: (row.days as Record<string, string> | null) || {
      mon: row.monday || 'OFF', tue: row.tuesday || 'OFF', wed: row.wednesday || 'OFF', thu: row.thursday || 'OFF',
      fri: row.friday || 'OFF', sat: row.saturday || 'OFF', sun: row.sunday || 'OFF',
    },
  }));
}

export async function loadDay(employeeId: string, now = new Date()) {
  const settings = settingsFromRows(await prisma.system_settings.findMany({ where: { key: { in: WORK_SCHEDULE_KEYS } }, select: { key: true, value: true } }));
  const clock = zonedParts(now, settings.timezone);
  const date = clock.ymd;
  const result = await loadAttendanceDay(employeeId, date, prisma, undefined, settings);
  return { ...result, clock };
}

/** Resolve an attendance date directly, without interpreting it in the server timezone. */
export async function loadAttendanceDay(employeeId: string, date: string, db: Prisma.TransactionClient = prisma, workLocationId?: string | null, settingsInput?: DayContext['settings']) {
  const settings = settingsInput ?? settingsFromRows(await db.system_settings.findMany({ where: { key: { in: WORK_SCHEDULE_KEYS } }, select: { key: true, value: true } }));
  const emp = await db.employees.findFirst({
    where: { id: employeeId, deleted_at: null },
    select: { id: true, default_work_location_id: true, attendance_late_exempt: true, branches: { select: placeSelect }, work_locations: { select: placeSelect } },
  });
  if (!emp) throw new AppError('Employee record not found', 404);
  const hasSite = Boolean(emp.default_work_location_id && emp.work_locations);
  const location = workLocationId ? await db.work_locations.findFirst({ where: { id: workLocationId, deleted_at: null }, select: placeSelect }) : null;
  const site = siteSchedule(emp.branches, location || (hasSite ? emp.work_locations : null));
  const [override] = await loadScheduleOverrides(db, employeeId, date, date);
  const assignment = override ? null : await db.shift_assignments.findFirst({
    where: { employee_id: employeeId, deleted_at: null, shifts: { shift_date: day0(date), deleted_at: null } },
    select: { shifts: { select: { start_time: true, end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, break_start: true, break_end: true, time_table: true, notes: true } } },
  });
  const assignedShift = assignment?.shifts ? { start_time: hhmm(assignment.shifts.start_time)!, end_time: hhmm(assignment.shifts.end_time)!, late_grace_minutes: assignment.shifts.late_grace_minutes, early_leave_grace_minutes: assignment.shifts.early_leave_grace_minutes, break_start: assignment.shifts.break_start, break_end: assignment.shifts.break_end, time_table: assignment.shifts.time_table, notes: assignment.shifts.notes } : null;
  // Same list as /reference/shifts, which the browser matched template codes against.
  const shifts = await db.shifts.findMany({ select: { id: true, name: true, code: true, notes: true, time_table: true, start_time: true, end_time: true, break_start: true, break_end: true, late_grace_minutes: true, early_leave_grace_minutes: true } });
  const ctx: DayContext = { employeeId, date, settings, site, override, assignedShift, shifts: shifts as ShiftRow[], templates: await loadTemplates(db) };
  return { ctx, assignmentRules: assignment?.shifts ?? null, defaultWorkLocationId: workLocationId || (hasSite ? emp.default_work_location_id : null), lateExempt: emp.attendance_late_exempt };
}

const MAX_OVERRIDE_DAYS = 31;

export async function loadAttendanceRange(employeeId: string, dates: string[]) {
  const first = dates[0];
  const last = dates[dates.length - 1];
  const overrideChunks = Array.from({ length: Math.ceil(dates.length / MAX_OVERRIDE_DAYS) }, (_, index) =>
    dates.slice(index * MAX_OVERRIDE_DAYS, (index + 1) * MAX_OVERRIDE_DAYS));
  const [settingRows, emp, overrides, assignments, shifts, templates] = await Promise.all([
    prisma.system_settings.findMany({ where: { key: { in: WORK_SCHEDULE_KEYS } }, select: { key: true, value: true } }),
    prisma.employees.findFirst({
      where: { id: employeeId, deleted_at: null },
      select: { default_work_location_id: true, branches: { select: placeSelect }, work_locations: { select: placeSelect } },
    }),
    Promise.all(overrideChunks.map((chunk) => loadScheduleOverrides(prisma, employeeId, chunk[0], chunk[chunk.length - 1]))).then((chunks) => chunks.flat()),
    prisma.shift_assignments.findMany({
      where: { employee_id: employeeId, deleted_at: null, shifts: { shift_date: { gte: day0(first), lte: day0(last) }, deleted_at: null } },
      select: { shifts: { select: { shift_date: true, start_time: true, end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, break_start: true, break_end: true, time_table: true, notes: true } } },
    }),
    prisma.shifts.findMany({ select: { id: true, name: true, code: true, notes: true, time_table: true, start_time: true, end_time: true, break_start: true, break_end: true, late_grace_minutes: true, early_leave_grace_minutes: true } }),
    loadTemplates(prisma),
  ]);
  if (!emp) throw new AppError('Employee record not found', 404);
  const settings = settingsFromRows(settingRows);
  const site = siteSchedule(emp.branches, emp.default_work_location_id ? emp.work_locations : null);
  const days = dates.map((date) => {
    const override = overrides.find((row) => row.date === date);
    const assigned = assignments.find((row) => row.shifts?.shift_date?.toISOString().slice(0, 10) === date)?.shifts ?? null;
    const assignedShift = assigned && !override
      ? { start_time: hhmm(assigned.start_time)!, end_time: hhmm(assigned.end_time)!, late_grace_minutes: assigned.late_grace_minutes, early_leave_grace_minutes: assigned.early_leave_grace_minutes, break_start: assigned.break_start, break_end: assigned.break_end, time_table: assigned.time_table, notes: assigned.notes }
      : null;
    const ctx: DayContext = { employeeId, date, settings, site, override, assignedShift, shifts: shifts as ShiftRow[], templates: templatesForDate(templates, employeeId, date) };
    return { ctx, assigned };
  });
  return { days };
}

export interface OutsideWorkRow {
  id: string; work_date: Date | null; work_status: string | null; work_checked_in_at: Date | null; created_at: Date | null;
}

export function pickOpenOutsideWork<T extends OutsideWorkRow>(rows: T[], date: string): T | null {
  const iso = (d: Date | null) => (d ? d.toISOString() : '');

  const isTodayRow = (r: T) =>
    iso(r.work_date).slice(0, 10) === date ||
    iso(r.work_checked_in_at).startsWith(date) ||
    iso(r.created_at).startsWith(date);
  const row = rows.find((r) => r.work_status === 'checked_in' && isTodayRow(r))
    || rows.find((r) => iso(r.work_date).slice(0, 10) === date || iso(r.work_checked_in_at).startsWith(date))
    || rows.find((r) => iso(r.created_at).startsWith(date) && r.work_status !== 'checked_out');
  return row && row.work_status !== 'checked_out' ? row : null;
}

export async function openOutsideWork(employeeId: string, date: string) {
  const start = new Date(`${date}T00:00:00.000Z`);
  const end = new Date(start); end.setUTCDate(end.getUTCDate() + 1);
  // Only rows that can match today's rule, newest first like the web list.
  const rows = await prisma.working_outside.findMany({
    where: {
      employee_id: employeeId, deleted_at: null,
      OR: [
        { work_status: 'checked_in' },
        { work_date: start },
        { work_checked_in_at: { gte: start, lt: end } },
        { created_at: { gte: start, lt: end } },
      ],
    },
    select: { id: true, work_date: true, work_status: true, work_checked_in_at: true, created_at: true },
    orderBy: { created_at: 'desc' },
  });
  return pickOpenOutsideWork(rows, date);
}

/** Finds a same-day completed outside session when no open outside session remains today. */
export async function completedOutsideWorkToday(
  employeeId: string,
  date: string,
  timeZone: string,
  clockInTime?: string | null,
) {
  const start = day0(date);
  const windowStart = new Date(start.getTime() - 86_400_000);
  const windowEnd = new Date(start.getTime() + 2 * 86_400_000);
  const rows = await prisma.working_outside.findMany({
    where: {
      employee_id: employeeId,
      deleted_at: null,
      OR: [
        { work_status: 'checked_in' },
        { work_status: 'checked_out', work_checked_out_at: { gte: windowStart, lt: windowEnd } },
      ],
    },
    select: { id: true, work_date: true, work_status: true, work_checked_in_at: true, work_checked_out_at: true, created_at: true },
    orderBy: { created_at: 'desc' },
  });
  const hasActiveToday = pickOpenOutsideWork(rows, date)?.work_status === 'checked_in'
    || rows.some((r) => r.work_status === 'checked_in' && r.work_checked_in_at && zonedParts(r.work_checked_in_at, timeZone).ymd === date);
  if (hasActiveToday) return null;
  return pickCompletedOutsideWorkForDay(rows, date, timeZone, clockInTime);
}

/** Projects a same-day completed outside checkout onto today's still-open attendance row. */
export async function reconcileOpenTodayRecordWithOutsideWork<T extends {
  date: Date;
  clock_in: Date | null;
  clock_out: Date | null;
  hours_worked: unknown;
  notes: string | null;
  current_status?: string | null;
}>(employeeId: string, rows: T[]): Promise<T[]> {
  if (!rows.some((row) => !row.clock_out)) return rows;
  const { ctx } = await loadDay(employeeId);
  const openToday = rows.find((row) => row.date.toISOString().slice(0, 10) === ctx.date && !row.clock_out);
  if (!openToday) return rows;
  const completed = await completedOutsideWorkToday(
    employeeId,
    ctx.date,
    ctx.settings.timezone,
    openToday.clock_in ? openToday.clock_in.toISOString().slice(11, 19) : null,
  );
  if (!completed) return rows;
  const times = dayTimes(ctx);
  return rows.map((row) => (row === openToday
    ? applyCompletedOutsideCheckoutToRow(row, completed.clockOutTime, { breakStart: times.breakStart, breakEnd: times.breakEnd })
    : row));
}
