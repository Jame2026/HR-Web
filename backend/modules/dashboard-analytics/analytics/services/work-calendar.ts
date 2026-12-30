/**
 * One row per employee per day that was scheduled or has attendance. Schedules, breaks and hours are
 * resolved by the same functions attendance check-in uses, loaded in bulk. Both attendance reports read
 * this, so their rules cannot drift apart.
 */
import { prisma } from '../../../../config/database.js';
import { overrideSelect, toDailyOverrides } from '../../../attendance/services/daily-overrides.js';
import { day0, loadTemplates } from '../../../attendance/services/self-attendance-context.js';
import { shiftWindowFor } from '../../../attendance/services/shift-window.js';
import {
  dayOfWeek, dayTimes, hhmm, hoursWorked, resolveDailySchedule, settingsFromRows, siteSchedule, templatesForDate,
  toMin, WORK_SCHEDULE_KEYS, type DayContext, type ShiftRow,
} from '../../../attendance/services/web-attendance-rules.js';
import { loadLeaveIndex } from '../../../attendance/services/attendance-leave-calendar.js';
import { loadMissionDays } from '../../../attendance/services/attendance-mission-days.js';
import { hasExitStatus } from '../../../../services/employee-exit-status.js';

const SATURDAY = 6;
const HALF_DAY_MINUTES = 5 * 60;
const DAY_SECONDS = 24 * 60 * 60;

const placeSelect = {
  name: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true,
  break_start_time: true, break_end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, is_four_punch_enabled: true,
} as const;

const recordSelect = {
  id: true, employee_id: true, date: true, status: true, clock_in: true, clock_out: true, late_minutes: true,
  clock_in_source: true, clock_in_recorded_by: true, clock_in_recorded_at: true,
  clock_out_source: true, clock_out_recorded_by: true, clock_out_recorded_at: true, edited_at: true,
} as const;

export interface CalendarDay {
  employee_id: string;
  date: string;
  /** Scheduled part of the day: 0, 0.5 or 1. */
  work: number;
  /** Approved leave as part of a day: 0, 0.5 or 1. */
  leave: number;
  outside: boolean;
  is_today: boolean;
  no_schedule: boolean;
  has_record: boolean;
  status: string | null;
  clock_in: string | null;
  clock_out: string | null;
  hours: number;
  /** Minutes from the shift start, for records saved as late. */
  late_minutes: number;
  in_source: string | null;
  in_by: string | null;
  in_at: string | null;
  out_source: string | null;
  out_by: string | null;
  out_at: string | null;
  edited: boolean;
}

export interface CalendarFilters {
  branchId: string | null;
  department?: string;
  search?: string;
  /** One exact employee. */
  person?: string;
  from: string;
  /** Never later than today. */
  to: string;
  today: string;
}

const ymd = (date: Date) => date.toISOString().slice(0, 10);
const clockText = (time: Date | null | undefined) => time?.toISOString().slice(11, 19) ?? null;
const seconds = (time: string) => toMin(time) * 60 + Number(time.slice(6, 8) || 0);

function datesBetween(from: string, to: string) {
  const dates: string[] = [];
  for (let day = day0(from); day <= day0(to); day.setUTCDate(day.getUTCDate() + 1)) dates.push(ymd(day));
  return dates;
}

function nextDate(date: string) {
  const day = day0(date);
  day.setUTCDate(day.getUTCDate() + 1);
  return ymd(day);
}

function matchesSearch(employee: { first_name: string; last_name: string; kh_name: string | null; employee_code: string | null }, search?: string) {
  const needle = search?.trim().toLowerCase();
  if (!needle) return true;
  return [`${employee.first_name} ${employee.last_name}`, `${employee.last_name} ${employee.first_name}`, employee.kh_name, employee.employee_code]
    .some((value) => value?.toLowerCase().includes(needle));
}

export async function loadStaff({ branchId, department, search, person, from, to }: CalendarFilters) {
  const rows = await prisma.employees.findMany({
    where: {
      deleted_at: null, join_date: { lte: day0(to) },
      ...(person ? { id: person } : {}),
      ...(branchId ? { branch_id: branchId } : {}),
      ...(department ? { department } : {}),
    },
    select: {
      id: true, branch_id: true, first_name: true, last_name: true, kh_name: true, employee_code: true, status: true,
      join_date: true, default_work_location_id: true,
      branches: { select: placeSelect }, work_locations: { select: placeSelect },
      employee_exits: { where: { status: 'active' }, select: { last_working_day: true } },
    },
  });
  return rows.flatMap((employee) => {
    const joined = ymd(employee.join_date);
    const left = employee.employee_exits.map((exit) => ymd(exit.last_working_day)).filter((date) => date >= joined).sort()[0];
    // Someone marked as gone without a leaving date cannot be placed in time.
    if (!left && hasExitStatus(employee.status)) return [];
    if (left && left < from) return [];
    return matchesSearch(employee, search) ? [{ ...employee, joined, left }] : [];
  });
}

async function loadScheduleData(employeeIds: string[], from: string, to: string) {
  const range = { gte: day0(from), lte: day0(to) };
  const [settingRows, shifts, templates, assignments, overrides, holidays, outside, missions, leave, records] = await Promise.all([
    prisma.system_settings.findMany({ where: { key: { in: WORK_SCHEDULE_KEYS } }, select: { key: true, value: true } }),
    prisma.shifts.findMany({ select: { id: true, name: true, code: true, notes: true, time_table: true, start_time: true, end_time: true, break_start: true, break_end: true, late_grace_minutes: true, early_leave_grace_minutes: true } }),
    loadTemplates(prisma),
    prisma.shift_assignments.findMany({
      where: { employee_id: { in: employeeIds }, deleted_at: null, shifts: { shift_date: range, deleted_at: null } },
      select: { employee_id: true, shifts: { select: { shift_date: true, start_time: true, end_time: true, break_start: true, break_end: true, late_grace_minutes: true, early_leave_grace_minutes: true } } },
    }),
    prisma.attendance_schedule_overrides.findMany({ where: { employee_id: { in: employeeIds }, date: range }, select: { ...overrideSelect, employee_id: true } }),
    prisma.holidays.findMany({ where: { deleted_at: null, date: range }, select: { date: true, branch_id: true } }),
    prisma.working_outside.findMany({
      where: { employee_id: { in: employeeIds }, deleted_at: null, work_date: range, work_checked_in_at: { not: null } },
      select: { employee_id: true, work_date: true },
    }),
    loadMissionDays({ employeeIds, from, to }),
    loadLeaveIndex({ employeeIds, from, to }),
    // One extra day, because a night shift can be checked out after midnight.
    prisma.attendance_records.findMany({
      where: { employee_id: { in: employeeIds }, deleted_at: null, date: { gte: day0(from), lte: day0(nextDate(to)) } },
      select: recordSelect,
    }),
  ]);
  const key = (employeeId: string, date: string) => `${employeeId}_${date}`;
  return {
    settings: settingsFromRows(settingRows),
    shifts: shifts as ShiftRow[],
    templates,
    leave,
    records: new Map(records.map((row) => [key(row.employee_id, ymd(row.date)), row])),
    assigned: new Map(assignments.map((row) => [key(row.employee_id, ymd(row.shifts.shift_date)), row.shifts])),
    overrides: new Map(overrides.flatMap((row) => toDailyOverrides([row]).map((day) => [key(row.employee_id, day.date), day] as const))),
    holidays: new Set(holidays.map((row) => `${row.branch_id ?? 'all'}_${ymd(row.date)}`)),
    outside: new Set([
      ...outside.map((row) => key(row.employee_id!, ymd(row.work_date!))),
      ...missions.map((row) => key(row.employeeId, row.date)),
    ]),
  };
}

type Staff = Awaited<ReturnType<typeof loadStaff>>[number];
type ScheduleData = Awaited<ReturnType<typeof loadScheduleData>>;
type Record_ = ScheduleData['records'] extends Map<string, infer Row> ? Row : never;

function scheduledDay(employee: Staff, date: string, data: ScheduleData) {
  const id = `${employee.id}_${date}`;
  const override = data.overrides.get(id);
  const assigned = override ? undefined : data.assigned.get(id);
  const ctx: DayContext = {
    employeeId: employee.id, date, settings: data.settings, override, shifts: data.shifts,
    site: siteSchedule(employee.branches, employee.default_work_location_id ? employee.work_locations : null),
    assignedShift: assigned
      ? { start_time: hhmm(assigned.start_time)!, end_time: hhmm(assigned.end_time)!, late_grace_minutes: assigned.late_grace_minutes, early_leave_grace_minutes: assigned.early_leave_grace_minutes }
      : null,
    templates: templatesForDate(data.templates, employee.id, date),
  };
  const times = dayTimes(ctx);
  const resolved = resolveDailySchedule(ctx);
  return {
    window: shiftWindowFor(ctx),
    breakStart: hhmm(assigned?.break_start ?? null) || resolved.breakStart || times.breakStart,
    breakEnd: hhmm(assigned?.break_end ?? null) || resolved.breakEnd || times.breakEnd,
  };
}

/** A night shift's check-out may have been saved on the next day as a record with no check-in. */
function withNightCheckout(record: Record_ | undefined, next: Record_ | undefined, overnight: boolean) {
  if (!overnight || !record?.clock_in || record.clock_out || !next || next.clock_in || !next.clock_out) return record;
  return {
    ...record,
    clock_out: next.clock_out, clock_out_source: next.clock_out_source,
    clock_out_recorded_by: next.clock_out_recorded_by, clock_out_recorded_at: next.clock_out_recorded_at,
  };
}

function buildDay(employee: Staff, date: string, data: ScheduleData, today: string, borrowed: Set<string>) {
  const id = `${employee.id}_${date}`;
  const { window, breakStart, breakEnd } = scheduledDay(employee, date, data);
  const hasSchedule = window.hasShift || (window.isOff && window.source !== 'default');
  const own = borrowed.has(id) ? undefined : data.records.get(id);
  const nextId = `${employee.id}_${nextDate(date)}`;
  const record = withNightCheckout(own, data.records.get(nextId), window.overnight);
  if (record && record !== own) borrowed.add(nextId);

  const holiday = data.holidays.has(`all_${date}`) || data.holidays.has(`${employee.branch_id}_${date}`);
  const halfDay = dayOfWeek(date) === SATURDAY && window.endMin - window.startMin <= HALF_DAY_MINUTES;
  let work = 0;
  if (window.hasShift && !holiday) work = halfDay ? 0.5 : 1;
  const onLeave = data.leave.get(employee.id, date);
  const leave = onLeave?.status === 'approved' ? Math.min(work, onLeave.portion === 'FULL' ? 1 : 0.5) : 0;

  const clockIn = clockText(record?.clock_in);
  const clockOut = clockText(record?.clock_out);
  let hours = 0;
  if (clockIn && clockOut) {
    const end = seconds(clockOut) + (window.overnight && seconds(clockOut) < seconds(clockIn) ? DAY_SECONDS : 0);
    hours = hoursWorked(seconds(clockIn), end, breakStart, breakEnd);
  }
  let lateMinutes = 0;
  if (record?.status === 'late') {
    let fromStart = clockIn && window.hasShift ? toMin(clockIn) - window.startMin : 0;
    if (window.overnight && fromStart < -12 * 60) fromStart += 24 * 60;
    lateMinutes = fromStart > 0 ? fromStart : record.late_minutes ?? 0;
  }

  const day: CalendarDay = {
    employee_id: employee.id, date, work, leave, hours, late_minutes: lateMinutes,
    outside: data.outside.has(id), is_today: date === today, no_schedule: false,
    has_record: Boolean(clockIn || clockOut), status: record?.status ?? null, clock_in: clockIn, clock_out: clockOut,
    in_source: record?.clock_in_source ?? null, in_by: record?.clock_in_recorded_by ?? null,
    in_at: record?.clock_in_recorded_at?.toISOString() ?? null,
    out_source: record?.clock_out_source ?? null, out_by: record?.clock_out_recorded_by ?? null,
    out_at: record?.clock_out_recorded_at?.toISOString() ?? null,
    edited: Boolean(record?.edited_at),
  };
  return { day, hasSchedule };
}

export async function loadWorkCalendar(filters: CalendarFilters) {
  const staff = await loadStaff(filters);
  const { from, to, today } = filters;
  const employeeIds = staff.map((row) => row.id);
  if (!staff.length || to < from) return { employeeIds, days: [] as CalendarDay[], unscheduled: [] as string[] };
  const data = await loadScheduleData(employeeIds, from, to);
  const days: CalendarDay[] = [];
  const unscheduled: string[] = [];
  const dates = datesBetween(from, to);

  for (const employee of staff) {
    const own: CalendarDay[] = [];
    const borrowed = new Set<string>();
    let hasSchedule = false;
    for (const date of dates) {
      if (date < employee.joined || (employee.left && date > employee.left)) continue;
      const built = buildDay(employee, date, data, today, borrowed);
      hasSchedule ||= built.hasSchedule;
      if (built.day.work > 0 || built.day.has_record) own.push(built.day);
    }
    if (!hasSchedule) {
      unscheduled.push(employee.id);
      for (const day of own) day.no_schedule = true;
    }
    days.push(...own);
  }
  return { employeeIds, days, unscheduled };
}
