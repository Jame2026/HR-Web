import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { loadWorkCalendar, type CalendarDay, type CalendarFilters } from './work-calendar.js';
import { classifiedDays, PAGE_SIZE } from './attendance-days.js';

export const SORT_COLUMNS = {
  employee: 'employee', division: 'division', department: 'department', position: 'position',
  present: 'present', late: 'late', absent: 'absent', leave: 'leave', hours: 'hours',
  attendance: 'attendance', punctuality: 'punctuality',
} as const;

export interface SummaryQuery extends CalendarFilters {
  sort: keyof typeof SORT_COLUMNS;
  direction: 'asc' | 'desc';
  page: number;
  /** Every row, for exports. */
  all?: boolean;
}

type Row = {
  id: string; code: string | null; employee: string; kh_name: string | null;
  division: string | null; department: string | null; position: string | null;
  present: number; late: number; absent: number; leave: number; hours: number; missing_checkouts: number;
  attendance: number | null; punctuality: number | null;
  total_rows: number; total_attendance: number | null; total_punctuality: number | null;
  total_absent: number; total_hours: number;
};

function summaryQuery(employeeIds: string[], days: CalendarDay[], query: SummaryQuery) {
  // Both identifiers come from fixed lists, never from the request text.
  const order = Prisma.raw(`${SORT_COLUMNS[query.sort]} ${query.direction === 'desc' ? 'DESC' : 'ASC'} NULLS LAST, employee, id`);
  return prisma.$queryRaw<Row[]>`
    WITH ${classifiedDays(days)}, per_employee AS (
      SELECT employee_id,
        SUM(due) AS work_days,
        SUM(leave_days) AS leave_days,
        SUM(present_days) AS present_days,
        SUM(late_days) AS late_days,
        SUM(absent_days) AS absent_days,
        SUM(hours) AS hours,
        COUNT(*) FILTER (WHERE missing_checkout) AS missing_checkouts
      FROM classified GROUP BY employee_id
    ), totals AS (
      SELECT e.id, e.employee_code AS code, trim(e.last_name || ' ' || e.first_name) AS employee, e.kh_name,
        e.division, e.department, COALESCE(NULLIF(e.position, ''), e.role) AS position,
        COALESCE(p.work_days, 0) AS work_days, COALESCE(p.leave_days, 0) AS leave,
        COALESCE(p.present_days, 0) AS present, COALESCE(p.late_days, 0) AS late,
        COALESCE(p.absent_days, 0) AS absent, COALESCE(p.hours, 0) AS hours,
        COALESCE(p.missing_checkouts, 0) AS missing_checkouts
      FROM public.employees e
      LEFT JOIN per_employee p ON p.employee_id = e.id
      WHERE e.id = ANY(${employeeIds}::uuid[])
    ), rated AS (
      SELECT *,
        ROUND(100 * present / NULLIF(work_days - leave, 0)) AS attendance,
        ROUND(100 * (present - late) / NULLIF(present, 0)) AS punctuality
      FROM totals
    )
    SELECT id, code, employee, kh_name, division, department, position,
      present::float8 AS present, late::float8 AS late, absent::float8 AS absent, leave::float8 AS leave,
      ROUND(hours, 1)::float8 AS hours, missing_checkouts::int AS missing_checkouts,
      attendance::int AS attendance, punctuality::int AS punctuality,
      (COUNT(*) OVER ())::int AS total_rows,
      -- Totals divide total days by total days; employee percentages are never averaged.
      ROUND(100 * SUM(present) OVER () / NULLIF(SUM(work_days - leave) OVER (), 0))::int AS total_attendance,
      ROUND(100 * SUM(present - late) OVER () / NULLIF(SUM(present) OVER (), 0))::int AS total_punctuality,
      (SUM(absent) OVER ())::float8 AS total_absent,
      ROUND(SUM(hours) OVER (), 1)::float8 AS total_hours
    FROM rated
    ORDER BY ${order}
    ${query.all ? Prisma.empty : Prisma.sql`LIMIT ${PAGE_SIZE} OFFSET ${(query.page - 1) * PAGE_SIZE}`}`;
}

export async function attendanceSummary(query: SummaryQuery) {
  const to = query.to > query.today ? query.today : query.to;
  const calendar = await loadWorkCalendar({ ...query, to });
  const rows = calendar.employeeIds.length
    ? await summaryQuery(calendar.employeeIds, calendar.days, query)
    : [];
  const first = rows[0];
  const unscheduled = new Set(calendar.unscheduled);
  return {
    rows: rows.map(({ total_rows, total_attendance, total_punctuality, total_absent, total_hours, ...row }) => ({
      ...row, no_schedule: unscheduled.has(row.id),
    })),
    total: first?.total_rows ?? 0,
    cards: {
      attendance: first?.total_attendance ?? null,
      punctuality: first?.total_punctuality ?? null,
      absent: first?.total_absent ?? 0,
      hours: first?.total_hours ?? 0,
    },
    pageSize: PAGE_SIZE,
  };
}
