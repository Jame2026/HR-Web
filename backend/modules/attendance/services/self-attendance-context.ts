import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { AppError } from '../../../utils/http-error.js';
import {
  hhmm, settingsFromRows, siteSchedule, WORK_SCHEDULE_KEYS, zonedParts,
  type DayContext, type ShiftRow, type TemplateRow,
} from './web-attendance-rules.js';

const placeSelect = {
  name: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true,
  break_start_time: true, break_end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, is_four_punch_enabled: true,
} as const;

export const day0 = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);

async function loadTemplates(db: Prisma.TransactionClient): Promise<TemplateRow[]> {
  const setting = await db.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
  if (setting?.value) {
    try {
      const parsed = JSON.parse(setting.value);
      if (Array.isArray(parsed) && parsed.length) return parsed as TemplateRow[];
    } catch { /* fall back to the table */ }
  }
  const rows = await db.schedule_templates.findMany({ where: { deleted_at: null }, include: { schedule_template_assignments: { select: { employee_id: true } } } });
  return rows.map((row) => ({
    status: row.status === 'Disabled' ? 'Disabled' : 'Active',
    assigned_employee_ids: row.schedule_template_assignments.map((a) => a.employee_id),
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
    select: { id: true, default_work_location_id: true, branches: { select: placeSelect }, work_locations: { select: placeSelect } },
  });
  if (!emp) throw new AppError('Employee record not found', 404);
  const hasSite = Boolean(emp.default_work_location_id && emp.work_locations);
  const location = workLocationId ? await db.work_locations.findFirst({ where: { id: workLocationId, deleted_at: null }, select: placeSelect }) : null;
  const site = siteSchedule(emp.branches, location || (hasSite ? emp.work_locations : null));
  const assignment = await db.shift_assignments.findFirst({
    where: { employee_id: employeeId, deleted_at: null, shifts: { shift_date: day0(date), deleted_at: null } },
    select: { shifts: { select: { start_time: true, end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, break_start: true, break_end: true, time_table: true, notes: true } } },
  });
  const assignedShift = assignment?.shifts ? { start_time: hhmm(assignment.shifts.start_time)!, end_time: hhmm(assignment.shifts.end_time)!, late_grace_minutes: assignment.shifts.late_grace_minutes, early_leave_grace_minutes: assignment.shifts.early_leave_grace_minutes } : null;
  // Same list as /reference/shifts, which the browser matched template codes against.
  const shifts = await db.shifts.findMany({ select: { id: true, name: true, code: true, notes: true, time_table: true, start_time: true, end_time: true, break_start: true, break_end: true, late_grace_minutes: true, early_leave_grace_minutes: true } });
  const ctx: DayContext = { employeeId, date, settings, site, assignedShift, shifts: shifts as ShiftRow[], templates: await loadTemplates(db) };
  return { ctx, assignmentRules: assignment?.shifts ?? null, defaultWorkLocationId: workLocationId || (hasSite ? emp.default_work_location_id : null) };
}
export interface OutsideWorkRow {
  id: string; work_date: Date | null; work_status: string | null; work_checked_in_at: Date | null; created_at: Date | null;
}

/**
 * Today's Working Outside record that still blocks office check-in/out, or null.
 * Mirrors the web self-service rule (useEmployeeOutsideWork): an active session wins,
 * then a record for today, then one created today; it blocks until checked out.
 * `rows` must be newest first, as the web list is.
 */
export function pickOpenOutsideWork<T extends OutsideWorkRow>(rows: T[], date: string): T | null {
  const iso = (d: Date | null) => (d ? d.toISOString() : '');
  const row = rows.find((r) => r.work_status === 'checked_in')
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
