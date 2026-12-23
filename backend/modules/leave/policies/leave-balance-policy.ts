import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ValidationError } from '../../../utils/http-error.js';
import {
  calculateAnnualLeaveAccrual,
  calculateCarryForward,
  calculateSeniorityDays,
  leaveDaysInsideYear,
  roundDays,
  toDateOnly,
  type AnnualLeaveAccrual,
} from '../services/annual-leave-carry-forward.js';
import {
  defaultLeaveTypePolicyConfig,
  readTypePolicyConfigs,
  resolveAnnualAllowance,
  resolveMonthlyEntitlement,
  type LeaveTypePolicyConfig,
} from './leave-type-policy-config.js';
import {
  computeAvailableBalance,
  matchesLeaveType,
  resolveCarryExpiryDate,
  slugFromCodeOrName,
  type AvailableBalanceResult,
} from './leave-balance-math.js';
import { codesForLeaveType } from './leave-type-rules.js';
import { loadActiveRules, pickEntitlementBand, type MatchedEntitlementBand } from './leave-entitlement-rule-band.js';
import { assertMonthlyRequestCap } from './leave-monthly-request-cap.js';
import { isFullTimeEmploymentType } from './leave-probation-scope.js';

type BalanceDb = Prisma.TransactionClient | typeof prisma;

function daysInCalendarMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export interface ResolvedLeaveType {
  type: { id: string; code: string; name: string; rate: Prisma.Decimal | number; is_unpaid: boolean; is_active: boolean };
  policy: LeaveTypePolicyConfig;
}

export async function resolveLeaveTypeAndPolicy(leaveTypeInput: string): Promise<ResolvedLeaveType | null> {
  const codes = codesForLeaveType(leaveTypeInput);
  const orClauses: Prisma.leave_typesWhereInput[] = [
    { code: { in: codes, mode: 'insensitive' } },
    { name: { equals: leaveTypeInput, mode: 'insensitive' } },
  ];
  if (/^[0-9a-f-]{36}$/i.test(leaveTypeInput)) {
    orClauses.unshift({ id: leaveTypeInput });
  }
  const rows = await prisma.leave_types.findMany({
    where: { OR: orClauses },
    select: { id: true, code: true, name: true, rate: true, is_unpaid: true, is_active: true },
  });
  const selected = rows.find((row) => row.is_active) ?? rows[0];
  if (!selected) return null;
  const configs = await readTypePolicyConfigs([{ id: selected.id, code: selected.code }]);
  return {
    type: selected,
    policy: configs.get(selected.id) ?? defaultLeaveTypePolicyConfig(selected.code),
  };
}

export interface BalanceEmployeeFacts {
  join_date: Date;
  start_date: Date | null;
  al_confirmed_at: Date | null;
  contract_type: string | null;
  employment_type?: string | null;
  annual_leave_days: number;
  last_working_day: Date | null;
  nationality: string | null;
  department: string | null;
}

export type ConfirmationSource = 'hr' | 'probation_length' | 'joining_date';

function addMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

export function resolveConfirmation(
  policy: Pick<LeaveTypePolicyConfig, 'require_probation_confirmation' | 'probation_length_months'>,
  emp: Pick<BalanceEmployeeFacts, 'al_confirmed_at' | 'start_date' | 'join_date' | 'employment_type'>,
): { date: Date | null; source: ConfirmationSource | null } {
  const joined = emp.start_date ?? emp.join_date;
  if (!isFullTimeEmploymentType(emp.employment_type)) return { date: joined ?? null, source: joined ? 'joining_date' : null };
  if (emp.al_confirmed_at) return { date: emp.al_confirmed_at, source: 'hr' };
  if (!policy.require_probation_confirmation) return { date: joined ?? null, source: joined ? 'joining_date' : null };
  const months = policy.probation_length_months ?? 0;
  if (months > 0 && joined) return { date: addMonthsUtc(joined, months), source: 'probation_length' };
  return { date: null, source: null };
}

export function effectiveConfirmationDate(
  policy: Pick<LeaveTypePolicyConfig, 'require_probation_confirmation' | 'probation_length_months'>,
  emp: Pick<BalanceEmployeeFacts, 'al_confirmed_at' | 'start_date' | 'join_date' | 'employment_type'>,
): Date | null {
  return resolveConfirmation(policy, emp).date;
}

export interface LeaveBalanceSnapshot {
  slug: string | null;
  year: number;
  asOf: string;
  rate: number;
  employee: BalanceEmployeeFacts;
  annualAllowance: number | null;
  monthlyEntitlement: number | null;
  accrual: AnnualLeaveAccrual | null;
  seniorityDays: number;
  entitlement: number;
  carriedIn: number;
  pendingCarriedIn: number;
  carryDetail: CarryForwardDetail | null;
  usedDays: number;
  balance: AvailableBalanceResult;
  entitlementRule: MatchedEntitlementBand | null;
}

export interface CarryForwardDetail {
  fromYear: number;
  accrual: AnnualLeaveAccrual;
  earned: number;
  seniority: number;
  carriedIntoPreviousYear: number;
  used: number;
  yearEndBalance: number;
  carried: number;
  forfeited: number;
  pending: boolean;
}

interface CarryRequestRow {
  leave_type: string | null;
  start_date: Date | string;
  end_date: Date | string;
  days: unknown;
}

export function previousYearCarry(input: {
  year: number;
  asOf: string;
  emp: BalanceEmployeeFacts;
  policy: LeaveTypePolicyConfig;
  annualAllowance: number;
  monthlyEntitlement: number;
  carriedIntoPreviousYear: number;
  usedInPreviousYear: number;
}): CarryForwardDetail | null {
  const { year, asOf, emp, policy } = input;
  const fromYear = year - 1;
  const accrual = calculateAnnualLeaveAccrual({
    year: fromYear,
    joinDate: emp.join_date,
    exitDate: emp.last_working_day,
    contractType: emp.contract_type,
    confirmedAt: effectiveConfirmationDate(policy, emp),
    asOf,
    policy: { ...policy, monthly_entitlement_days: input.monthlyEntitlement },
  });
  if (!accrual.eligible || accrual.status === 'not_started') return null;
  const pending = accrual.status === 'pending_probation';
  const earned = accrual.status === 'credited' ? accrual.days : pending ? accrual.pendingDays : 0;
  const seniority = accrual.status === 'credited' ? calculateSeniorityDays(emp.join_date, `${fromYear}-12-31`, policy) : 0;
  const carriedIntoPreviousYear = roundDays(Math.max(0, input.carriedIntoPreviousYear));
  const accrued = Math.max(0, Math.min(earned + seniority, input.annualAllowance + seniority - carriedIntoPreviousYear));
  const result = calculateCarryForward({
    carriedIn: carriedIntoPreviousYear,
    accrued,
    used: input.usedInPreviousYear,
    canCarryForward: policy.allow_carry_over,
    maxCarryOver: policy.max_carry_over_days,
    minBalance: policy.carry_over_min_balance,
  });
  return {
    fromYear,
    accrual,
    earned,
    seniority,
    carriedIntoPreviousYear,
    used: input.usedInPreviousYear,
    yearEndBalance: result.yearEndBalance,
    carried: result.carried,
    forfeited: result.forfeited,
    pending,
  };
}

function usedDaysInYear(rows: CarryRequestRow[], year: number, rate: number, matches: (leaveType: string | null) => boolean): number {
  let total = 0;
  for (const row of rows) {
    if (!matches(row.leave_type)) continue;
    total = roundDays(total + leaveDaysInsideYear({ start_date: row.start_date, end_date: row.end_date, days: Number(row.days) }, year) * rate);
  }
  return total;
}

export interface LeaveBalanceSnapshotInput {
  employeeId: string;
  resolved: ResolvedLeaveType;
  startDate: string;
  excludeLeaveId?: string;
  asOfOverride?: string;
}

export function balanceAsOf(policy: LeaveTypePolicyConfig, startIso: string): string {
  const year = Number(startIso.slice(0, 4));
  const month = Number(startIso.slice(5, 7));
  return policy.balance_type === 'monthly' || !policy.is_yearly_entitlement
    ? `${year}-${String(month).padStart(2, '0')}-${String(daysInCalendarMonth(year, month)).padStart(2, '0')}`
    : `${year}-12-31`;
}

function bandMonthlyDays(band: MatchedEntitlementBand['band']): number {
  return band.monthly_days > 0 ? band.monthly_days : band.annual_days / 12;
}

export async function computeLeaveBalanceSnapshot(
  db: BalanceDb,
  input: LeaveBalanceSnapshotInput,
): Promise<LeaveBalanceSnapshot | null> {
  const { type, policy } = input.resolved;
  const rate = Math.max(0, Number(type.rate ?? 1));
  const startIso = input.startDate.slice(0, 10);
  const year = Number(startIso.slice(0, 4));
  const month = Number(startIso.slice(5, 7));
  if (!Number.isInteger(year) || !Number.isInteger(month)) return null;

  const slug = slugFromCodeOrName(type.code) ?? slugFromCodeOrName(type.name);
  const yearStart = new Date(`${year}-01-01T00:00:00.000Z`);
  const yearEnd = new Date(`${year}-12-31T00:00:00.000Z`);
  const previousYearStart = new Date(`${year - 1}-01-01T00:00:00.000Z`);
  const asOf = input.asOfOverride ?? balanceAsOf(policy, startIso);

  const [employeeRows, carryRows, policyRows, requestRows, entitlementRules] = await Promise.all([
    db.$queryRaw<BalanceEmployeeFacts[]>`
      SELECT e.join_date, e.start_date, e.al_confirmed_at, e.contract_type, e.employment_type, e.annual_leave_days, e.nationality, e.department, x.last_working_day
      FROM public.employees e
      LEFT JOIN LATERAL (
        SELECT ex.last_working_day FROM public.employee_exits ex
        WHERE ex.employee_id = e.id
        ORDER BY ex.last_working_day DESC LIMIT 1
      ) x ON TRUE
      WHERE e.id = ${input.employeeId}::uuid`,
    slug === 'annual'
      ? db.$queryRaw<Array<{ carried_days: string | number }>>`
          SELECT carried_days FROM public.al_carry_forwards
          WHERE employee_id = ${input.employeeId}::uuid AND to_year = ${year - 1}::int LIMIT 1`
      : Promise.resolve([]),
    slug && slug !== 'annual'
      ? db.$queryRaw<Array<{ default_days: number | null }>>`
          SELECT default_days FROM public.leave_type_policies WHERE type = ${slug} LIMIT 1`
      : Promise.resolve([]),
    db.leave_requests.findMany({
      where: {
        employee_id: input.employeeId,
        deleted_at: null,
        status: { in: ['approved', 'recorded', 'pending', 'Approved', 'Recorded', 'Pending'] },
        start_date: { lte: yearEnd },
        end_date: { gte: slug === 'annual' ? previousYearStart : yearStart },
        ...(input.excludeLeaveId ? { id: { not: input.excludeLeaveId } } : {}),
      },
      select: { leave_type: true, start_date: true, end_date: true, days: true },
    }),
    loadActiveRules(db),
  ]);

  const emp = employeeRows[0];
  if (!emp) return null;
  const entitlementRule = pickEntitlementBand(entitlementRules, type.code, emp, startIso);
  const ruleBand = entitlementRule?.band ?? null;

  let entitlement: number;
  let carriedIn = 0;
  let pendingCarriedIn = 0;
  let carryDetail: CarryForwardDetail | null = null;
  let accrual: AnnualLeaveAccrual | null = null;
  let seniorityDays = 0;
  let annualAllowance: number | null = null;
  let monthlyEntitlement: number | null = null;

  if (slug === 'annual') {
    annualAllowance = ruleBand ? ruleBand.annual_days : resolveAnnualAllowance(policy, emp.annual_leave_days);
    monthlyEntitlement = ruleBand ? bandMonthlyDays(ruleBand) : resolveMonthlyEntitlement(policy, emp.annual_leave_days);
    accrual = calculateAnnualLeaveAccrual({
      year,
      joinDate: emp.join_date,
      exitDate: emp.last_working_day,
      contractType: emp.contract_type,
      confirmedAt: effectiveConfirmationDate(policy, emp),
      asOf,
      policy: { ...policy, monthly_entitlement_days: monthlyEntitlement },
    });
    const credited = accrual.status === 'credited';
    seniorityDays = credited ? calculateSeniorityDays(emp.join_date, asOf < `${year}-12-31` ? asOf : `${year}-12-31`, policy) : 0;
    const baseEntitlement = !policy.allow_prorate && policy.is_yearly_entitlement && accrual.eligible && accrual.confirmed
      ? (policy.balance_type === 'monthly' ? roundDays((annualAllowance / 12) * month) : annualAllowance)
      : accrual.days;
    entitlement = roundDays(baseEntitlement + seniorityDays);
    const storedCarry = Number(carryRows[0]?.carried_days ?? 0);
    carryDetail = policy.allow_carry_over
      ? previousYearCarry({
          year,
          asOf,
          emp,
          policy,
          annualAllowance,
          monthlyEntitlement,
          carriedIntoPreviousYear: Number.isFinite(storedCarry) ? storedCarry : 0,
          usedInPreviousYear: usedDaysInYear(requestRows, year - 1, rate, (leaveType) => leaveType !== null && matchesLeaveType(leaveType, type, slug)),
        })
      : null;
    if (carryDetail?.pending) pendingCarriedIn = carryDetail.carried;
    else carriedIn = carryDetail?.carried ?? 0;
  } else if (ruleBand) {
    entitlement = policy.balance_type === 'monthly' ? roundDays(bandMonthlyDays(ruleBand) * month) : ruleBand.annual_days;
  } else {
    const baseDefault = policyRows[0]?.default_days ?? null;
    if (baseDefault === null || baseDefault <= 0) return null;
    entitlement = policy.balance_type === 'monthly' ? roundDays((baseDefault / 12) * month) : baseDefault;
  }

  const expiryDate = resolveCarryExpiryDate(
    year,
    policy.allow_carry_over ? policy.carry_over_expire_type : 'never',
    policy.carry_over_expire_months,
  );

  let usedBeforeExpiry = 0;
  let usedAfterExpiry = 0;
  for (const row of requestRows) {
    if (!matchesLeaveType(row.leave_type, type, slug)) continue;
    const reqDays = roundDays(leaveDaysInsideYear({ start_date: row.start_date, end_date: row.end_date, days: Number(row.days) }, year) * rate);
    const rowStart = toDateOnly(row.start_date) ?? `${year}-01-01`;
    if (expiryDate && rowStart > expiryDate) {
      usedAfterExpiry = roundDays(usedAfterExpiry + reqDays);
    } else {
      usedBeforeExpiry = roundDays(usedBeforeExpiry + reqDays);
    }
  }

  const balance = computeAvailableBalance({
    entitlement,
    carriedIn,
    usedBeforeExpiry,
    usedAfterExpiry,
    startDate: startIso,
    year,
    expireType: policy.allow_carry_over ? policy.carry_over_expire_type : 'never',
    expireMonths: policy.carry_over_expire_months,
  });

  return {
    slug,
    year,
    asOf,
    rate,
    employee: emp,
    annualAllowance,
    monthlyEntitlement,
    accrual,
    seniorityDays,
    entitlement,
    carriedIn,
    pendingCarriedIn,
    carryDetail,
    usedDays: roundDays(usedBeforeExpiry + usedAfterExpiry),
    balance,
    entitlementRule,
  };
}

export interface AssertLeaveBalanceInput {
  employeeId: string;
  leaveTypeInput: string;
  startDate: string;
  endDate: string;
  days: number;
  excludeLeaveId?: string;
}

export async function assertLeaveBalanceAllowed(
  tx: Prisma.TransactionClient,
  input: AssertLeaveBalanceInput,
): Promise<void> {
  const resolved = await resolveLeaveTypeAndPolicy(input.leaveTypeInput);
  if (!resolved) return;

  const { type, policy } = resolved;
  const rate = Math.max(0, Number(type.rate ?? 1));
  const requestedDays = roundDays(input.days * rate);
  if (requestedDays <= 0) return;

  const snapshot = await computeLeaveBalanceSnapshot(tx, {
    employeeId: input.employeeId,
    resolved,
    startDate: input.startDate,
    excludeLeaveId: input.excludeLeaveId,
  });
  if (!snapshot) return;

  await assertMonthlyRequestCap(tx, {
    employeeId: input.employeeId,
    type,
    slug: snapshot.slug,
    rate,
    startDate: input.startDate,
    endDate: input.endDate,
    days: input.days,
    cap: snapshot.entitlementRule?.band.max_request_monthly ?? 0,
    excludeLeaveId: input.excludeLeaveId,
  });
  if (type.is_unpaid || policy.allow_negative_balance) return;

  if (requestedDays > snapshot.balance.available) {
    throw new ValidationError(
      `Insufficient ${type.name} balance: requested ${requestedDays} day(s), available ${Math.max(0, snapshot.balance.available)} day(s)`,
    );
  }
}
