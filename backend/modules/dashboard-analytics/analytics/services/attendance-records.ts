import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { classifiedDays, PAGE_SIZE } from './attendance-days.js';
import { loadWorkCalendar, type CalendarDay, type CalendarFilters } from './work-calendar.js';

export const RECORD_STATUSES = ['ontime', 'late', 'absent', 'leave', 'missing', 'not_started', 'extra', 'no_schedule'] as const;
export const RECORD_SOURCES = ['self', 'manual', 'device', 'time_request', 'auto', 'none'] as const;

export const RECORD_SORTS = {
  day: ['date', 'employee', 'division', 'department', 'position', 'clock_in', 'clock_out', 'source', 'hours', 'status'],
  employee: ['employee', 'division', 'department', 'position', 'days', 'ontime', 'late', 'late_minutes', 'absent', 'leave', 'hours'],
} as const;

export interface RecordsQuery extends CalendarFilters {
  view: 'day' | 'employee';
  status?: (typeof RECORD_STATUSES)[number];
  source?: (typeof RECORD_SOURCES)[number];
  sort?: string;
  direction?: 'asc' | 'desc';
  page: number;
  all?: boolean;
}

function filterSql({ status, source }: RecordsQuery) {
  const conditions = [Prisma.sql`(work > 0 OR has_record)`];
  if (status === 'missing') conditions.push(Prisma.sql`missing_checkout`);
  else if (status) conditions.push(Prisma.sql`state = ${status}`);
  if (source === 'none') conditions.push(Prisma.sql`((clock_in IS NOT NULL AND in_source IS NULL) OR (clock_out IS NOT NULL AND out_source IS NULL))`);
  else if (source) conditions.push(Prisma.sql`(in_source = ${source} OR out_source = ${source})`);
  return Prisma.join(conditions, ' AND ');
}

/** Column names come from the fixed lists above, never from the request text. */
function orderSql({ view, sort, direction }: RecordsQuery) {
  const allowed: readonly string[] = RECORD_SORTS[view];
  const fallback = view === 'day' ? 'date' : 'employee';
  const column = sort && allowed.includes(sort) ? sort : fallback;
  const descending = direction ? direction === 'desc' : column === 'date';
  const names: Record<string, string> = { source: 'in_source', status: 'state' };
  return Prisma.raw(`${names[column] ?? column} ${descending ? 'DESC' : 'ASC'} NULLS LAST, employee, ${view === 'day' ? 'date DESC, ' : ''}id`);
}

const people = Prisma.sql`
  SELECT id AS person_id, trim(last_name || ' ' || first_name) AS employee, kh_name, division, department,
    COALESCE(NULLIF(position, ''), role) AS position
  FROM public.employees`;

type Totals = { total_rows: number; total_ontime: number; total_late: number; total_absent: number; total_leave: number };

const totals = Prisma.sql`
  (COUNT(*) OVER ())::int AS total_rows,
  (SUM(ontime_days) OVER ())::float8 AS total_ontime,
  (SUM(late_total) OVER ())::float8 AS total_late,
  (SUM(absent_total) OVER ())::float8 AS total_absent,
  (SUM(leave_total) OVER ())::float8 AS total_leave`;

function rowsQuery(days: CalendarDay[], query: RecordsQuery) {
  const limit = query.all ? Prisma.empty : Prisma.sql`LIMIT ${PAGE_SIZE} OFFSET ${(query.page - 1) * PAGE_SIZE}`;
  const filtered = Prisma.sql`WITH ${classifiedDays(days)}, filtered AS (SELECT * FROM classified WHERE ${filterSql(query)}), people AS (${people})`;

  if (query.view === 'day') {
    return prisma.$queryRaw<(Totals & Record<string, unknown>)[]>`
      ${filtered}, listed AS (
        SELECT f.employee_id || '_' || f.date AS id, f.employee_id, f.date, p.employee, p.kh_name, p.division, p.department, p.position,
          f.clock_in, f.clock_out, f.in_source, f.in_by, f.in_at, f.out_source, f.out_by, f.out_at, f.edited,
          f.hours, f.late_minutes, f.state, f.missing_checkout, f.leave_days,
          f.present_days - f.late_days AS ontime_days, f.late_days AS late_total, f.absent_days AS absent_total, f.leave_days AS leave_total
        FROM filtered f JOIN people p ON p.person_id = f.employee_id
      )
      SELECT id, employee_id, date::text AS date, employee, kh_name, division, department, position, clock_in, clock_out,
        in_source, in_by, in_at, out_source, out_by, out_at, edited, hours::float8 AS hours, late_minutes,
        state, missing_checkout, leave_days::float8 AS leave_days, ${totals}
      FROM listed ORDER BY ${orderSql(query)} ${limit}`;
  }
  return prisma.$queryRaw<(Totals & Record<string, unknown>)[]>`
    ${filtered}, per_employee AS (
      SELECT employee_id, SUM(due) AS days, SUM(present_days - late_days) AS ontime_days, SUM(late_days) AS late_total,
        SUM(late_minutes) AS late_minutes, SUM(absent_days) AS absent_total, SUM(leave_days) AS leave_total, SUM(hours) AS hours
      FROM filtered GROUP BY employee_id
    ), listed AS (
      SELECT g.employee_id AS id, p.employee, p.kh_name, p.division, p.department, p.position,
        g.days, g.ontime_days, g.late_total, g.late_minutes, g.absent_total, g.leave_total, g.hours,
        g.ontime_days AS ontime, g.late_total AS late, g.absent_total AS absent, g.leave_total AS leave
      FROM per_employee g JOIN people p ON p.person_id = g.employee_id
    )
    SELECT id, id AS employee_id, employee, kh_name, division, department, position, days::float8 AS days,
      ontime::float8 AS ontime, late::float8 AS late, late_minutes::int AS late_minutes,
      absent::float8 AS absent, leave::float8 AS leave, ROUND(hours, 1)::float8 AS hours, ${totals}
    FROM listed ORDER BY ${orderSql(query)} ${limit}`;
}

export async function attendanceRecordsReport(query: RecordsQuery) {
  const to = query.to > query.today ? query.today : query.to;
  const calendar = await loadWorkCalendar({ ...query, to });
  const rows = calendar.days.length ? await rowsQuery(calendar.days, query) : [];
  const first = rows[0];
  return {
    rows: rows.map(({ total_rows, total_ontime, total_late, total_absent, total_leave, ...row }) => row),
    total: first?.total_rows ?? 0,
    cards: {
      ontime: first?.total_ontime ?? 0,
      late: first?.total_late ?? 0,
      absent: first?.total_absent ?? 0,
      leave: first?.total_leave ?? 0,
    },
    pageSize: PAGE_SIZE,
  };
}
