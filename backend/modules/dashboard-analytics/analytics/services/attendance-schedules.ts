/**
 * The planned roster: dated shift assignments, per-day overrides and weekly templates. No check-in data.
 * There is no required headcount in the database, so coverage and shortfalls are not reported.
 */
import { prisma } from '../../../../config/database.js';
import { overrideSelect, toDailyOverrides } from '../../../attendance/services/daily-overrides.js';
import { day0, loadTemplates } from '../../../attendance/services/self-attendance-context.js';
import {
  dayOfWeek, hoursWorked, scheduleFromShift, templateDay, templatesForDate, toMin, type Resolved, type ShiftRow,
} from '../../../attendance/services/web-attendance-rules.js';
import { loadLeaveIndex } from '../../../attendance/services/attendance-leave-calendar.js';
import { PAGE_SIZE } from './attendance-days.js';
import { loadStaff } from './work-calendar.js';

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_MINUTES = 24 * 60;
const MAX_DAY_COLUMNS = 7;

export interface SchedulesQuery {
  branchId: string | null;
  department?: string;
  search?: string;
  shift?: string;
  from: string;
  to: string;
  today: string;
  view: 'shift' | 'employee';
  sort?: string;
  direction?: 'asc' | 'desc';
  page: number;
  all?: boolean;
}

const shiftSelect = {
  id: true, name: true, code: true, notes: true, time_table: true, start_time: true, end_time: true,
  break_start: true, break_end: true, late_grace_minutes: true, early_leave_grace_minutes: true,
} as const;

interface Plan { name: string; start: string; end: string; hours: number }

/** Shift length without its unpaid break; a night shift runs into the next day. */
export function planFrom(name: string, resolved: Resolved): Plan {
  const start = toMin(resolved.startTime);
  let end = toMin(resolved.endTime);
  if (end <= start) end += DAY_MINUTES;
  const paid = hoursWorked(start * 60, end * 60, resolved.breakStart ?? '00:00', resolved.breakEnd ?? '00:00');
  return { name, start: resolved.startTime.slice(0, 5), end: resolved.endTime.slice(0, 5), hours: paid };
}

interface Entry {
  employeeId: string;
  date: string;
  branchId: string | null;
  plan: Plan;
  onLeave: boolean;
  leavePending: boolean;
  overlap: boolean;
}
type Staff = Awaited<ReturnType<typeof loadStaff>>[number];

const ymd = (date: Date) => date.toISOString().slice(0, 10);

function datesBetween(from: string, to: string) {
  const dates: string[] = [];
  for (let day = day0(from); day <= day0(to); day.setUTCDate(day.getUTCDate() + 1)) dates.push(ymd(day));
  return dates;
}

async function loadRoster({ branchId, from, to, today }: SchedulesQuery) {
  // Everyone in the branch: a department or name filter must not change who is on a shift.
  const staff = await loadStaff({ branchId, from, to, today });
  const ids = staff.map((row) => row.id);
  const range = { gte: day0(from), lte: day0(to) };
  const [shifts, templates, dated, overrides, holidays, leave, departments] = await Promise.all([
    prisma.shifts.findMany({ select: shiftSelect }),
    loadTemplates(prisma),
    prisma.shifts.findMany({
      where: { deleted_at: null, shift_date: range, ...(branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : {}) },
      select: { ...shiftSelect, shift_date: true, branch_id: true, shift_assignments: { where: { deleted_at: null }, select: { employee_id: true } } },
    }),
    prisma.attendance_schedule_overrides.findMany({ where: { employee_id: { in: ids }, date: range }, select: { ...overrideSelect, employee_id: true } }),
    prisma.holidays.findMany({ where: { deleted_at: null, date: range }, select: { date: true, branch_id: true } }),
    loadLeaveIndex({ employeeIds: ids, from, to }),
    prisma.employees.findMany({ where: { id: { in: ids } }, select: { id: true, department: true, division: true, position: true, role: true } }),
  ]);
  return {
    staff, shifts: shifts as ShiftRow[], templates, dated, leave,
    overrides: new Map<string, ReturnType<typeof toDailyOverrides>[number]>(overrides.flatMap((row) => {
      const [day] = toDailyOverrides([row]);
      return day ? [[`${row.employee_id}_${day.date}`, day] as const] : [];
    })),
    holidays: new Set(holidays.map((row) => `${row.branch_id ?? 'all'}_${ymd(row.date)}`)),
    info: new Map(departments.map((row) => [row.id, row])),
  };
}
type Roster = Awaited<ReturnType<typeof loadRoster>>;

type DayPlan = { plans: { plan: Plan; branchId: string | null }[]; off: 'Day off' | 'Holiday' | null };

/** Priority matches attendance: a per-day override, then dated assignments, then the weekly template. */
function dayPlan(employee: Staff, date: string, roster: Roster, assigned: Map<string, DayPlan['plans']>): DayPlan {
  const key = `${employee.id}_${date}`;
  const override = roster.overrides.get(key);
  if (override) {
    if (override.isOff) return { plans: [], off: 'Day off' };
    return { plans: [{ plan: planFrom(override.shiftTitle, override), branchId: employee.branch_id }], off: null };
  }
  const own = assigned.get(key);
  if (own) return { plans: own, off: null };
  if (roster.holidays.has(`all_${date}`) || roster.holidays.has(`${employee.branch_id}_${date}`)) return { plans: [], off: 'Holiday' };
  const [template] = templatesForDate(roster.templates, employee.id, date);
  const value = template?.days?.[DAY_KEYS[dayOfWeek(date)]]?.trim();
  if (!value) return { plans: [], off: null };
  const { resolved, shift } = templateDay(value, roster.shifts);
  if (resolved.isOff) return { plans: [], off: 'Day off' };
  return { plans: [{ plan: planFrom(shift?.name ?? value, resolved), branchId: employee.branch_id }], off: null };
}

function markOverlaps(entries: Entry[]) {
  const span = (entry: Entry) => {
    const start = Date.parse(`${entry.date}T00:00:00Z`) / 60_000 + toMin(entry.plan.start);
    const end = Date.parse(`${entry.date}T00:00:00Z`) / 60_000 + toMin(entry.plan.end);
    return [start, end > start ? end : end + DAY_MINUTES] as const;
  };
  const byEmployee = new Map<string, Entry[]>();
  for (const entry of entries) byEmployee.set(entry.employeeId, [...(byEmployee.get(entry.employeeId) ?? []), entry]);
  for (const own of byEmployee.values()) {
    own.sort((a, b) => span(a)[0] - span(b)[0]);
    let latest: Entry | undefined;
    for (const entry of own) {
      if (latest && span(entry)[0] < span(latest)[1]) { entry.overlap = true; latest.overlap = true; }
      if (!latest || span(entry)[1] > span(latest)[1]) latest = entry;
    }
  }
}

function buildEntries(roster: Roster, dates: string[]) {
  const assigned = new Map<string, DayPlan['plans']>();
  for (const shift of roster.dated) {
    const plan = planFrom(shift.name, scheduleFromShift(shift as ShiftRow, 'assignment'));
    for (const { employee_id } of shift.shift_assignments) {
      const key = `${employee_id}_${ymd(shift.shift_date)}`;
      assigned.set(key, [...(assigned.get(key) ?? []), { plan, branchId: shift.branch_id }]);
    }
  }
  const entries: Entry[] = [];
  const offDays = new Map<string, 'Day off' | 'Holiday'>();
  for (const employee of roster.staff) {
    for (const date of dates) {
      if (date < employee.joined || (employee.left && date > employee.left)) continue;
      const day = dayPlan(employee, date, roster, assigned);
      if (day.off) offDays.set(`${employee.id}_${date}`, day.off);
      const leave = roster.leave.get(employee.id, date);
      for (const { plan, branchId } of day.plans) {
        entries.push({
          employeeId: employee.id, date, branchId: branchId ?? employee.branch_id, plan, overlap: false,
          onLeave: leave?.status === 'approved' && leave.portion === 'FULL',
          leavePending: leave?.status === 'pending',
        });
      }
    }
  }
  markOverlaps(entries);
  return { entries, offDays };
}

const shiftKey = (date: string, branchId: string | null, plan: Plan) => `${date}|${branchId}|${plan.name}|${plan.start}|${plan.end}`;
const round = (value: number) => Math.round(value * 100) / 100;

function shiftRows(roster: Roster, entries: Entry[], branchNames: Map<string, string>, names: Map<string, string>) {
  const rows = new Map<string, { id: string; date: string; shift: string; branch: string; time: string; hoursEach: number; entries: Entry[] }>();
  const add = (date: string, branchId: string | null, plan: Plan) => {
    const id = shiftKey(date, branchId, plan);
    const row = rows.get(id) ?? {
      id, date, shift: plan.name, branch: branchNames.get(branchId ?? '') ?? '–',
      time: `${plan.start} – ${plan.end}`, hoursEach: plan.hours, entries: [] as Entry[],
    };
    rows.set(id, row);
    return row;
  };
  // Dated shifts appear even with nobody on them.
  for (const shift of roster.dated) add(ymd(shift.shift_date), shift.branch_id, planFrom(shift.name, scheduleFromShift(shift as ShiftRow, 'assignment')));
  for (const entry of entries) add(entry.date, entry.branchId, entry.plan).entries.push(entry);
  const person = (entry: Entry) => ({ name: names.get(entry.employeeId) ?? '', leavePending: entry.leavePending, overlap: entry.overlap });
  return [...rows.values()].map(({ entries: all, hoursEach, ...row }) => {
    const working = all.filter((entry) => !entry.onLeave);
    return {
      ...row,
      assigned: working.length,
      hours: round(hoursEach * working.length),
      employees: working.map(person),
      onLeave: all.filter((entry) => entry.onLeave).map(person),
      leavePending: working.some((entry) => entry.leavePending),
      overlap: working.some((entry) => entry.overlap),
      employeeIds: all.map((entry) => entry.employeeId),
      workingIds: working.map((entry) => entry.employeeId),
    };
  });
}

function employeeRows(roster: Roster, people: Staff[], entries: Entry[], offDays: Map<string, string>, dates: string[]) {
  return people.flatMap((employee) => {
    const own = entries.filter((entry) => entry.employeeId === employee.id);
    if (!own.length) return [];
    const shiftNames = [...new Set(own.map((entry) => entry.plan.name))];
    const cells = dates.length > MAX_DAY_COLUMNS ? {} : Object.fromEntries(dates.map((date) => {
      const day = own.filter((entry) => entry.date === date);
      if (!day.length) return [date, { off: offDays.get(`${employee.id}_${date}`) ?? null }];
      if (day.every((entry) => entry.onLeave)) return [date, { off: 'Leave' }];
      return [date, {
        off: null,
        shifts: day.map((entry) => ({ name: shiftNames.length > 1 ? entry.plan.name : '', time: `${entry.plan.start}–${entry.plan.end}`, leavePending: entry.leavePending, overlap: entry.overlap })),
      }];
    }));
    const working = own.filter((entry) => !entry.onLeave);
    const info = roster.info.get(employee.id);
    return [{
      id: employee.id,
      employee: `${employee.last_name} ${employee.first_name}`.trim(),
      kh_name: employee.kh_name,
      division: info?.division ?? null,
      department: info?.department ?? null,
      position: info?.position || info?.role || null,
      shift: shiftNames.join(', '),
      cells,
      days: new Set(working.map((entry) => entry.date)).size,
      leave_days: new Set(own.filter((entry) => entry.onLeave).map((entry) => entry.date)).size,
      hours: round(working.reduce((sum, entry) => sum + entry.plan.hours, 0)),
      overlap: working.some((entry) => entry.overlap),
    }];
  });
}

const SORTS = {
  shift: ['date', 'shift', 'branch', 'time', 'assigned', 'hours'],
  employee: ['employee', 'division', 'department', 'position', 'shift', 'days', 'leave_days', 'hours'],
};

function sorted<Row extends Record<string, unknown>>(rows: Row[], { view, sort, direction }: SchedulesQuery) {
  const column = sort && SORTS[view].includes(sort) ? sort : SORTS[view][0];
  const sign = direction === 'desc' ? -1 : 1;
  const compare = (a: unknown, b: unknown) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? '')));
  return rows.sort((a, b) => sign * compare(a[column], b[column]) || compare(a.time, b.time) || compare(a.id, b.id));
}

export async function attendanceSchedulesReport(query: SchedulesQuery) {
  const dates = datesBetween(query.from, query.to);
  const [roster, branches] = await Promise.all([
    loadRoster(query),
    prisma.branches.findMany({ select: { id: true, name: true } }),
  ]);
  const { entries, offDays } = buildEntries(roster, dates);
  const names = new Map(roster.staff.map((row) => [row.id, `${row.last_name} ${row.first_name}`.trim()]));
  const all = shiftRows(roster, entries, new Map(branches.map((row) => [row.id, row.name])), names);
  const shiftNames = [...new Set(all.map((row) => row.shift))].sort((a, b) => a.localeCompare(b));

  const needle = query.search?.trim().toLowerCase();
  const filtersPeople = Boolean(query.department || needle);
  const people = roster.staff.filter((row) => {
    if (query.department && roster.info.get(row.id)?.department !== query.department) return false;
    if (!needle) return true;
    return [`${row.first_name} ${row.last_name}`, `${row.last_name} ${row.first_name}`, row.kh_name, row.employee_code]
      .some((value) => value?.toLowerCase().includes(needle));
  });
  const peopleIds = new Set(people.map((row) => row.id));
  // Filters choose which shifts show; every shown shift keeps its whole team.
  const shown = all.filter((row) => (!query.shift || row.shift === query.shift) && (!filtersPeople || row.employeeIds.some((id) => peopleIds.has(id))));
  const cards = {
    shifts: shown.length,
    assigned: new Set(shown.flatMap((row) => row.workingIds)).size,
    hours: round(shown.reduce((sum, row) => sum + row.hours, 0)),
  };

  const listed: Record<string, unknown>[] = query.view === 'shift'
    ? shown.map(({ employeeIds: _all, workingIds: _working, ...row }) => row)
    : employeeRows(roster, people, query.shift ? entries.filter((entry) => entry.plan.name === query.shift) : entries, offDays, dates);
  const ordered = sorted(listed, query);
  return {
    rows: query.all ? ordered : ordered.slice((query.page - 1) * PAGE_SIZE, query.page * PAGE_SIZE),
    total: ordered.length,
    pageSize: PAGE_SIZE,
    cards,
    shiftNames,
    dayColumns: dates.length > MAX_DAY_COLUMNS ? [] : dates,
  };
}
