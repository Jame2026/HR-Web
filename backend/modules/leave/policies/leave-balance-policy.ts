import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { ValidationError } from '../../../utils/http-error.js';
import {
  AL_MONTHLY_DAYS,
  calculateAnnualLeaveAccrual,
  leaveDaysInsideYear,
  roundDays,
  toDateOnly,
} from '../services/annual-leave-carry-forward.js';
import {
  defaultLeaveTypePolicyConfig,
  readTypePolicyConfigs,
} from './leave-type-policy-config.js';
import {
  computeAvailableBalance,
  matchesLeaveType,
  resolveCarryExpiryDate,
  slugFromCodeOrName,
} from './leave-balance-math.js';
import { codesForLeaveType } from './leave-type-rules.js';

function daysInCalendarMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

async function resolveLeaveTypeAndPolicy(leaveTypeInput: string) {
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
  if (type.is_unpaid || policy.allow_negative_balance) return;

  const rate = Math.max(0, Number(type.rate ?? 1));
  const requestedDays = roundDays(input.days * rate);
  if (requestedDays <= 0) return;

  const startIso = input.startDate.slice(0, 10);
  const year = Number(startIso.slice(0, 4));
  const month = Number(startIso.slice(5, 7));
  if (!Number.isInteger(year) || !Number.isInteger(month)) return;

  const slug = slugFromCodeOrName(type.code) ?? slugFromCodeOrName(type.name);
  const yearStart = new Date(`${year}-01-01T00:00:00.000Z`);
  const yearEnd = new Date(`${year}-12-31T00:00:00.000Z`);
  const asOf = policy.balance_type === 'monthly' || !policy.is_yearly_entitlement
    ? `${year}-${String(month).padStart(2, '0')}-${String(daysInCalendarMonth(year, month)).padStart(2, '0')}`
    : `${year}-12-31`;

  const [employeeRows, carryRows, policyRows, requestRows] = await Promise.all([
    tx.$queryRaw<Array<{
      join_date: Date; start_date: Date | null; al_confirmed_at: Date | null;
      contract_type: string | null; annual_leave_days: number; last_working_day: Date | null;
    }>>`
      SELECT e.join_date, e.start_date, e.al_confirmed_at, e.contract_type, e.annual_leave_days, x.last_working_day
      FROM public.employees e
      LEFT JOIN LATERAL (
        SELECT ex.last_working_day FROM public.employee_exits ex
        WHERE ex.employee_id = e.id
        ORDER BY ex.last_working_day DESC LIMIT 1
      ) x ON TRUE
      WHERE e.id = ${input.employeeId}::uuid`,
    slug === 'annual'
      ? tx.$queryRaw<Array<{ carried_days: string | number }>>`
          SELECT carried_days FROM public.al_carry_forwards
          WHERE employee_id = ${input.employeeId}::uuid AND to_year = ${year}::int LIMIT 1`
      : Promise.resolve([]),
    slug && slug !== 'annual'
      ? tx.$queryRaw<Array<{ default_days: number | null }>>`
          SELECT default_days FROM public.leave_type_policies WHERE type = ${slug} LIMIT 1`
      : Promise.resolve([]),
    tx.leave_requests.findMany({
      where: {
        employee_id: input.employeeId,
        deleted_at: null,
        status: { in: ['approved', 'recorded', 'pending', 'Approved', 'Recorded', 'Pending'] },
        start_date: { lte: yearEnd },
        end_date: { gte: yearStart },
        ...(input.excludeLeaveId ? { id: { not: input.excludeLeaveId } } : {}),
      },
      select: { leave_type: true, start_date: true, end_date: true, days: true },
    }),
  ]);

  const emp = employeeRows[0];
  if (!emp) return;

  let entitlement: number;
  let carriedIn = 0;

  if (slug === 'annual') {
    const annualAllowance = emp.annual_leave_days > 0 ? emp.annual_leave_days : AL_MONTHLY_DAYS * 12;
    const accrued = calculateAnnualLeaveAccrual({
      year,
      joinDate: emp.join_date,
      exitDate: emp.last_working_day,
      contractType: emp.contract_type,
      confirmedAt: emp.al_confirmed_at ?? emp.start_date ?? emp.join_date,
      asOf,
      policy: { ...policy, monthly_entitlement_days: roundDays(annualAllowance / 12) },
    });
    entitlement = !policy.allow_prorate && policy.is_yearly_entitlement && accrued.eligible && accrued.confirmed
      ? (policy.balance_type === 'monthly' ? roundDays((annualAllowance / 12) * month) : annualAllowance)
      : accrued.days;
    const rawCarry = Number(carryRows[0]?.carried_days ?? 0);
    carriedIn = policy.allow_carry_over && Number.isFinite(rawCarry)
      ? roundDays(Math.min(Math.max(0, rawCarry), policy.max_carry_over_days))
      : 0;
  } else {
    const baseDefault = policyRows[0]?.default_days ?? null;
    if (baseDefault === null || baseDefault <= 0) return;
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

  if (requestedDays > balance.available) {
    throw new ValidationError(
      `Insufficient ${type.name} balance: requested ${requestedDays} day(s), available ${Math.max(0, balance.available)} day(s)`,
    );
  }
}
