import { ConflictError } from '../../../utils/http-error.js';
import { prisma } from '../../../config/database.js';
import {
  defaultLeaveTypePolicyConfig,
  readTypePolicyConfigs,
  resolveAnnualAllowance,
  resolveMonthlyEntitlement,
  type LeaveTypePolicyConfig,
} from '../policies/leave-type-policy-config.js';
import {
  calculateAnnualLeaveAccrual,
  calculateCarryForward,
  calculateSeniorityDays,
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

export function toDays(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? roundDays(parsed) : 0;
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

  private async loadAnnualPolicy(): Promise<LeaveTypePolicyConfig> {
    const al = await prisma.leave_types.findFirst({
      where: { code: { equals: 'AL', mode: 'insensitive' } },
      select: { id: true, code: true },
    });
    if (!al) return defaultLeaveTypePolicyConfig('AL');
    const configs = await readTypePolicyConfigs([al]);
    return configs.get(al.id) ?? defaultLeaveTypePolicyConfig('AL');
  }

  planEmployee(
    row: EmployeeYearEndRow,
    fromYear: number,
    policy: LeaveTypePolicyConfig = defaultLeaveTypePolicyConfig('AL'),
  ): RolloverEmployeeResult | CarryForwardSkipReason {
    const facts = yearEndFacts(row);
    const skipReason = carryForwardSkipReason(facts, fromYear);
    if (skipReason) return skipReason;

    const allowance = resolveAnnualAllowance(policy, row.annual_leave_days);
    const yearEnd = `${fromYear}-12-31`;
    const seniority = calculateSeniorityDays(row.join_date, yearEnd, policy);
    const accrued = calculateAnnualLeaveAccrual({
      year: fromYear,
      joinDate: row.join_date,
      exitDate: row.last_working_day,
      contractType: row.contract_type,
      confirmedAt: facts.confirmedAt,
      asOf: `${fromYear}-12-31`,
      policy: { ...policy, monthly_entitlement_days: resolveMonthlyEntitlement(policy, row.annual_leave_days) },
    }).days + seniority;

    const carriedIn = toDays(row.carried_in);
    const result = calculateCarryForward({
      carriedIn,
      accrued: Math.min(accrued, allowance + seniority - carriedIn),
      used: toDays(row.used_days),
      canCarryForward: policy.allow_carry_over,
      maxCarryOver: policy.max_carry_over_days,
      minBalance: policy.carry_over_min_balance,
    });

    return {
      employeeId: row.id,
      carried: result.carried,
      forfeited: result.forfeited,
      yearEndBalance: result.yearEndBalance,
    };
  }

  private async assertNextYearStaysPositive(rows: CarryForwardWriteRow[], policy: LeaveTypePolicyConfig): Promise<void> {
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
            policy: { ...policy, monthly_entitlement_days: resolveMonthlyEntitlement(policy, facts.annual_leave_days) },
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

  async rolloverAnnualLeave(fromYear: number, options: RolloverOptions = {}): Promise<RolloverSummary> {
    const toYear = fromYear + 1;
    const [rows, policy] = await Promise.all([
      this.repository.yearEndEmployees(fromYear, options.employeeId),
      this.loadAnnualPolicy(),
    ]);

    const processed: RolloverEmployeeResult[] = [];
    const skipped: RolloverSkippedEmployee[] = [];
    const writable: CarryForwardWriteRow[] = [];

    for (const row of rows) {
      const planned = this.planEmployee(row, fromYear, policy);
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

    await this.assertNextYearStaysPositive(writable, policy);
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

  async previewRollover(fromYear: number, employeeId?: string) {
    const [rows, policy] = await Promise.all([
      this.repository.yearEndEmployees(fromYear, employeeId),
      this.loadAnnualPolicy(),
    ]);
    const tally = new Map<string, number>();
    let totalCarried = 0;
    for (const row of rows) {
      const planned = this.planEmployee(row, fromYear, policy);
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
