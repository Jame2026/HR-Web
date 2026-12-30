import { Prisma } from '@prisma/client';
import type { CalendarDay } from './work-calendar.js';

export const PAGE_SIZE = 25;

/**
 * The one definition of present, late, absent, leave and day status. `classified` is what every
 * attendance report counts from.
 */
export function classifiedDays(days: CalendarDay[]) {
  return Prisma.sql`
    days AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(days)}::jsonb) AS d(
        employee_id uuid, date date, work numeric, leave numeric, outside boolean, is_today boolean,
        no_schedule boolean, has_record boolean, status text, clock_in text, clock_out text, hours numeric,
        late_minutes int, in_source text, in_by text, in_at text, out_source text, out_by text, out_at text, edited boolean)
    ), attended AS (
      SELECT *, (clock_in IS NOT NULL OR COALESCE(status IN ('ontime', 'present', 'late', 'remote'), false) OR outside) AS attended
      FROM days
    ), due AS (
      -- Today counts only approved leave until there is a check-in.
      SELECT *, CASE WHEN is_today AND NOT attended THEN LEAST(leave, work) ELSE work END AS due FROM attended
    ), classified AS (
      SELECT *,
        LEAST(leave, due) AS leave_days,
        CASE WHEN attended THEN due - LEAST(leave, due) ELSE 0 END AS present_days,
        CASE WHEN attended AND status = 'late' THEN due - LEAST(leave, due) ELSE 0 END AS late_days,
        CASE WHEN NOT attended THEN due - LEAST(leave, due) ELSE 0 END AS absent_days,
        (clock_in IS NOT NULL AND clock_out IS NULL AND NOT is_today) AS missing_checkout,
        CASE
          WHEN work > 0 AND leave >= work THEN 'leave'
          WHEN is_today AND NOT attended AND work > 0 THEN 'not_started'
          WHEN no_schedule THEN 'no_schedule'
          WHEN work = 0 THEN 'extra'
          WHEN NOT attended THEN 'absent'
          WHEN status = 'late' THEN 'late'
          ELSE 'ontime'
        END AS state
      FROM due
    )`;
}
