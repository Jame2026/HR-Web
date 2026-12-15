import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';

export interface EmployeeYearEndRow {
  id: string;
  first_name: string;
  last_name: string;
  display_name: string | null;
  contract_type: string | null;
  hiring_status: string | null;
  status: string;
  join_date: Date;
  start_date: Date | null;
  al_confirmed_at: Date | null;
  deleted_at: Date | null;
  annual_leave_days: number;
  last_working_day: Date | null;
  used_days: string | number | null;
  carried_in: string | number | null;
}

export interface AccrualFactsRow {
  id: string;
  join_date: Date;
  start_date: Date | null;
  al_confirmed_at: Date | null;
  contract_type: string | null;
  last_working_day: Date | null;
}

export interface CarryForwardRow {
  employee_id: string;
  carry_day_count: string | number;
}

export interface CarryForwardWriteRow {
  employeeId: string;
  fromYear: number;
  toYear: number;
  yearEndBalance: number;
  carried: number;
  forfeited: number;
}

/**
 * SQL boundary for the annual-leave rollover. Everything that needs a join against
 * employee_exits or an aggregate over leave_requests lives here so the service stays pure
 * calculation plus one transaction.
 */
export class AnnualLeaveRolloverRepository {
  /** Year-end facts for every employee who could carry, with the year's used days already summed. */
  yearEndEmployees(fromYear: number, employeeId?: string): Promise<EmployeeYearEndRow[]> {
    const employeeFilter = employeeId ? Prisma.sql`AND e.id = ${employeeId}::uuid` : Prisma.empty;
    return prisma.$queryRaw<EmployeeYearEndRow[]>`
      SELECT e.id, e.first_name, e.last_name, e.display_name, e.contract_type,
             e.hiring_status, e.status, e.join_date, e.start_date, e.al_confirmed_at,
             e.deleted_at, e.annual_leave_days,
             x.last_working_day,
             used.used_days,
             carry.carried_days AS carried_in
        FROM public.employees e
        LEFT JOIN LATERAL (
          SELECT ex.last_working_day FROM public.employee_exits ex
           WHERE ex.employee_id = e.id
           ORDER BY ex.last_working_day DESC LIMIT 1
        ) x ON TRUE
        LEFT JOIN LATERAL (
          SELECT COALESCE(SUM(CASE
                   WHEN lr.leave_type ILIKE '%annual%' AND lr.status IN ('approved', 'recorded') AND lr.deleted_at IS NULL
                   THEN lr.days ELSE 0 END), 0) AS used_days
            FROM public.leave_requests lr
           WHERE lr.employee_id = e.id
             AND lr.start_date <= make_date(${fromYear}::int, 12, 31)
             AND lr.end_date   >= make_date(${fromYear}::int, 1, 1)
        ) used ON TRUE
        LEFT JOIN public.al_carry_forwards carry
          ON carry.employee_id = e.id AND carry.to_year = ${fromYear}
       WHERE e.deleted_at IS NULL
         ${employeeFilter}
       ORDER BY e.id`;
  }

  accrualFacts(employeeIds: string[]): Promise<AccrualFactsRow[]> {
    return prisma.$queryRaw<AccrualFactsRow[]>`
      SELECT e.id, e.join_date, e.start_date, e.al_confirmed_at, e.contract_type, x.last_working_day
        FROM public.employees e
        LEFT JOIN LATERAL (
          SELECT ex.last_working_day FROM public.employee_exits ex
           WHERE ex.employee_id = e.id ORDER BY ex.last_working_day DESC LIMIT 1
        ) x ON TRUE
       WHERE e.id = ANY(${employeeIds}::uuid[])`;
  }

  /** Approved annual leave whose dates fall inside `year`, summed per employee. */
  approvedDaysInYear(year: number, employeeIds: string[]): Promise<Array<{ employee_id: string; used_days: string }>> {
    return prisma.$queryRaw<Array<{ employee_id: string; used_days: string }>>`
      SELECT lr.employee_id, COALESCE(SUM(lr.days), 0) AS used_days
        FROM public.leave_requests lr
       WHERE lr.employee_id = ANY(${employeeIds}::uuid[])
         AND lr.status IN ('approved', 'recorded')
         AND lr.deleted_at IS NULL
         AND lr.leave_type ILIKE '%annual%'
         AND lr.start_date <= make_date(${year}::int, 12, 31)
         AND lr.end_date   >= make_date(${year}::int, 1, 1)
       GROUP BY lr.employee_id`;
  }

  carriedInForYear(year: number, employeeIds?: string[]): Promise<CarryForwardRow[]> {
    return employeeIds?.length
      ? prisma.$queryRaw<CarryForwardRow[]>`
          SELECT employee_id, carried_days AS carry_day_count FROM public.al_carry_forwards
           WHERE to_year = ${year} AND employee_id = ANY(${employeeIds}::uuid[])`
      : prisma.$queryRaw<CarryForwardRow[]>`
          SELECT employee_id, carried_days AS carry_day_count FROM public.al_carry_forwards
           WHERE to_year = ${year}`;
  }

  async saveAll(rows: CarryForwardWriteRow[], processedBy: string | null): Promise<void> {
    await prisma.$transaction(async (tx) => {
      for (const row of rows) {
        await tx.$executeRaw`
          INSERT INTO public.al_carry_forwards
            (employee_id, from_year, to_year, year_end_balance, carried_days, forfeited_days, processed_at, processed_by)
          VALUES (${row.employeeId}::uuid, ${row.fromYear}, ${row.toYear},
                  ${row.yearEndBalance}, ${row.carried}, ${row.forfeited}, now(), ${processedBy})
          ON CONFLICT ON CONSTRAINT al_carry_forwards_employee_year_key
          DO UPDATE SET
            year_end_balance = EXCLUDED.year_end_balance,
            carried_days     = EXCLUDED.carried_days,
            forfeited_days   = EXCLUDED.forfeited_days,
            processed_at     = EXCLUDED.processed_at,
            processed_by     = EXCLUDED.processed_by`;
      }
    });
  }

  async rolledOverYears(): Promise<number[]> {
    const rows = await prisma.$queryRaw<Array<{ from_year: number }>>`
      SELECT DISTINCT from_year FROM public.al_carry_forwards ORDER BY from_year DESC`;
    return rows.map((row) => Number(row.from_year));
  }

  async isYearRolledOver(year: number, employeeId?: string): Promise<boolean> {
    const rows = employeeId
      ? await prisma.$queryRaw<Array<{ found: boolean }>>`
          SELECT EXISTS (SELECT 1 FROM public.al_carry_forwards
                          WHERE from_year = ${year} AND employee_id = ${employeeId}::uuid) AS found`
      : await prisma.$queryRaw<Array<{ found: boolean }>>`
          SELECT EXISTS (SELECT 1 FROM public.al_carry_forwards WHERE from_year = ${year}) AS found`;
    return Boolean(rows[0]?.found);
  }
}

export const annualLeaveRolloverRepository = new AnnualLeaveRolloverRepository();
