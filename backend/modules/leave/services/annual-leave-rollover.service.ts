import { ConflictError } from '../../../utils/http-error.js';
import {
  AL_MONTHLY_DAYS,
  calculateAnnualLeaveAccrual,
  calculateCarryForward,
  roundDays,
} from './annual-leave-carry-forward.js';
import {
  carryForwardSkipReason,
  type CarryForwardSkipReason,
  type YearEndEmployeeFacts,
} from './annual-leave-rollover-rules.js';
import {
  annualLeaveRolloverRepository,
  type AnnualLeaveRolloverRepository,
  type CarryForwardWriteRow,
  type EmployeeYearEndRow,
} from '../repositories/annual-leave-rollover.repository.js';

export interface RolloverOptions {
  employeeId?: string;
  processedBy?: string | null;
}

export interface RolloverEmployeeResult {
  employeeId: string;
  carried: number;
  forfeited: number;
  yearEndBalance: number;
}

export interface RolloverSkippedEmployee {
  employeeId: string;
  reason: CarryForwardSkipReason;
}

export interface RolloverSummary {
  fromYear: number;
  toYear: number;
  processed: RolloverEmployeeResult[];
  skipped: RolloverSkippedEmployee[];
  totalCarried: number;
  totalForfeited: number;
}

/** Postgres NUMERIC arrives from `pg` as a string; every day value crosses this boundary. */
export function toDays(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? roundDays(parsed) : 0;
}

/** The employee's own allowance, never below the policy's monthly rate times twelve. */
function annualAllowance(annualLeaveDays: number): number {
  return annualLeaveDays > 0 ? annualLeaveDays : AL_MONTHLY_DAYS * 12;
}

function yearEndFacts(row: EmployeeYearEndRow): YearEndEmployeeFacts {
  return {
    contractType: row.contract_type,
    hiringStatus: row.hiring_status,
    employeeStatus: row.status,
    confirmedAt: row.al_confirmed_at ?? row.start_date,
    deletedAt: row.deleted_at,
    lastWorkingDay: row.last_working_day,
  };
}

export class AnnualLeaveRolloverService {
  constructor(private readonly repository: AnnualLeaveRolloverRepository = annualLeaveRolloverRepository) {}

  /** Pure per-employee decision: the transaction then writes exactly what this returns. */
  planEmployee(row: EmployeeYearEndRow, fromYear: number): RolloverEmployeeResult | CarryForwardSkipReason {
    const facts = yearEndFacts(row);
    const skipReason = carryForwardSkipReason(facts, fromYear);
    if (skipReason) return skipReason;

    const accrued = calculateAnnualLeaveAccrual({
      year: fromYear,
      joinDate: row.join_date,
      exitDate: row.last_working_day,
      contractType: row.contract_type,
      confirmedAt: facts.confirmedAt,
      asOf: `${fromYear}-12-31`,
    }).days;

    const allowance = annualAllowance(row.annual_leave_days);
    const carriedIn = toDays(row.carried_in);
    const result = calculateCarryForward({
      carriedIn,
      accrued: Math.min(accrued, allowance - carriedIn),
      used: toDays(row.used_days),
      canCarryForward: true,
    });

    return {
      employeeId: row.id,
      carried: result.carried,
      forfeited: result.forfeited,
      yearEndBalance: result.yearEndBalance,
    };
  }

  /**
   * `carried_in` for the new year is the row being written, and the new year may already have
   * approved leave against the old (larger) value. Refuse the whole run rather than persist a
   * negative balance there — edge case 2 of the policy.
   */
  private async assertNextYearStaysPositive(rows: CarryForwardWriteRow[]): Promise<void> {
    if (rows.length === 0) return;
    const employeeIds = rows.map((row) => row.employeeId);
    const toYear = rows[0].toYear;

    const [usedRows, factsRows] = await Promise.all([
      this.repository.approvedDaysInYear(toYear, employeeIds),
      this.repository.accrualFacts(employeeIds),
    ]);

    const usedByEmployee = new Map(usedRows.map((row) => [row.employee_id, toDays(row.used_days)]));
    const factsByEmployee = new Map(factsRows.map((row) => [row.id, row]));

    const offending = rows.filter((row) => {
      const facts = factsByEmployee.get(row.employeeId);
      const accruedNext = facts
        ? calculateAnnualLeaveAccrual({
            year: toYear,
            joinDate: facts.join_date,
            exitDate: facts.last_working_day,
            contractType: facts.contract_type,
            confirmedAt: facts.al_confirmed_at ?? facts.start_date,
            asOf: `${toYear}-12-31`,
          }).days
        : 0;
      return roundDays(row.carried + accruedNext - (usedByEmployee.get(row.employeeId) ?? 0)) < 0;
    });

    if (offending.length > 0) {
      throw new ConflictError(
        `Re-running ${rows[0].fromYear} would leave ${offending.length} employee(s) with a negative ${toYear} balance: ` +
          offending.map((row) => row.employeeId).join(', '),
      );
    }
  }

  /**
   * Idempotent: rows are upserted on (employee_id, from_year) and every value is recomputed from
   * the source tables, so re-running a year recalculates instead of accumulating.
   */
  async rolloverAnnualLeave(fromYear: number, options: RolloverOptions = {}): Promise<RolloverSummary> {
    const toYear = fromYear + 1;
    const rows = await this.repository.yearEndEmployees(fromYear, options.employeeId);

    const processed: RolloverEmployeeResult[] = [];
    const skipped: RolloverSkippedEmployee[] = [];
    const writable: CarryForwardWriteRow[] = [];

    for (const row of rows) {
      const planned = this.planEmployee(row, fromYear);
      if (typeof planned === 'string') {
        skipped.push({ employeeId: row.id, reason: planned });
        continue;
      }
      processed.push(planned);
      writable.push({
        employeeId: planned.employeeId,
        fromYear,
        toYear,
        yearEndBalance: planned.yearEndBalance,
        carried: planned.carried,
        forfeited: planned.forfeited,
      });
    }

    await this.assertNextYearStaysPositive(writable);
    await this.repository.saveAll(writable, options.processedBy ?? null);

    return {
      fromYear,
      toYear,
      processed,
      skipped,
      totalCarried: roundDays(processed.reduce((sum, row) => sum + row.carried, 0)),
      totalForfeited: roundDays(processed.reduce((sum, row) => sum + row.forfeited, 0)),
    };
  }

  /** Dry run: the same decisions as `rolloverAnnualLeave` without writing anything. */
  async previewRollover(fromYear: number, employeeId?: string) {
    const rows = await this.repository.yearEndEmployees(fromYear, employeeId);
    const tally = new Map<string, number>();
    let totalCarried = 0;
    for (const row of rows) {
      const planned = this.planEmployee(row, fromYear);
      if (typeof planned === 'string') {
        tally.set(planned, (tally.get(planned) ?? 0) + 1);
      } else {
        tally.set('would-carry', (tally.get('would-carry') ?? 0) + 1);
        totalCarried = roundDays(totalCarried + planned.carried);
      }
    }
    return {
      fromYear,
      toYear: fromYear + 1,
      considered: rows.length,
      totalCarried,
      tally: [...tally].map(([label, count]) => ({ label, count })),
    };
  }

  /** `carried_in` for a year is the previous row's `carried_days`. */
  async carriedInForYear(year: number, employeeIds?: string[]): Promise<Map<string, number>> {
    const rows = await this.repository.carriedInForYear(year, employeeIds);
    return new Map(rows.map((row) => [row.employee_id, toDays(row.carry_day_count)]));
  }

  rolledOverYears(): Promise<number[]> {
    return this.repository.rolledOverYears();
  }

  isYearRolledOver(year: number, employeeId?: string): Promise<boolean> {
    return this.repository.isYearRolledOver(year, employeeId);
  }
}

export const annualLeaveRolloverService = new AnnualLeaveRolloverService();
