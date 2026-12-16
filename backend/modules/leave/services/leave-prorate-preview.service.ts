import { prisma } from '../../../config/database.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';
import {
  computeLeaveBalanceSnapshot,
  resolveConfirmation,
  type ResolvedLeaveType,
} from '../policies/leave-balance-policy.js';
import {
  normalizeLeaveTypePolicyConfig,
  partialMonthRuleIssues,
  readTypePolicyConfigs,
  type LeaveTypePolicyConfig,
} from '../policies/leave-type-policy-config.js';
import { toDateOnly, todayInLeaveTimeZone, type AccrualMonth } from './annual-leave-carry-forward.js';

export interface ProratePreviewInput {
  employeeId: string;
  leaveTypeId?: string;
  code: string;
  name?: string;
  policyConfig?: Partial<LeaveTypePolicyConfig>;
  asOf?: string;
}

function monthLabel(year: number, month: number): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function presentMonths(year: number, months: AccrualMonth[], status: 'credited' | 'pending') {
  return months.map((entry) => ({
    year,
    month: entry.month,
    label: monthLabel(year, entry.month),
    eligible_days: entry.eligibleDays,
    days: entry.days,
    partial: entry.isProratedMonth,
    explanation: entry.explanation,
    explanation_key: entry.explanationKey,
    explanation_values: entry.explanationValues,
    status,
  }));
}

async function resolveDraftType(input: ProratePreviewInput): Promise<{ resolved: ResolvedLeaveType; storedUpdatedAt: Date | null }> {
  const stored = input.leaveTypeId
    ? await prisma.leave_types.findUnique({
        where: { id: input.leaveTypeId },
        select: { id: true, code: true, name: true, rate: true, is_unpaid: true, is_active: true, updated_at: true },
      })
    : null;
  if (input.leaveTypeId && !stored) throw new NotFoundError('Leave type not found');

  const code = stored?.code ?? input.code;
  const storedConfig = stored ? (await readTypePolicyConfigs([{ id: stored.id, code }])).get(stored.id) : undefined;
  const policy = normalizeLeaveTypePolicyConfig(code, { ...storedConfig, ...input.policyConfig });
  const issues = partialMonthRuleIssues(policy);
  if (issues.length > 0) throw new ValidationError('Invalid partial-month earning rules', { partial_month_rules: issues });

  return {
    resolved: {
      type: stored ?? { id: 'draft', code, name: input.name ?? code, rate: 1, is_unpaid: false, is_active: true },
      policy,
    },
    storedUpdatedAt: stored?.updated_at ?? null,
  };
}

export async function previewAnnualLeaveProrate(input: ProratePreviewInput) {
  const asOf = toDateOnly(input.asOf) ?? todayInLeaveTimeZone();
  const [{ resolved, storedUpdatedAt }, employee] = await Promise.all([
    resolveDraftType(input),
    prisma.employees.findFirst({
      where: { id: input.employeeId, deleted_at: null },
      select: {
        id: true, employee_code: true, first_name: true, last_name: true, display_name: true,
        contract_type: true, hiring_status: true, status: true, annual_leave_days: true,
        branches: { select: { name: true, company_name: true } },
      },
    }),
  ]);
  if (!employee) throw new NotFoundError('Employee not found');

  const snapshot = await computeLeaveBalanceSnapshot(prisma, {
    employeeId: employee.id,
    resolved,
    startDate: asOf,
    asOfOverride: asOf,
  });
  if (!snapshot) throw new ValidationError('This leave type has no entitlement to preview');

  const accrual = snapshot.accrual;
  const carry = snapshot.carryDetail;
  const confirmation = resolveConfirmation(resolved.policy, snapshot.employee);
  const showPreviousMonths = carry?.pending ?? false;
  const name = employee.display_name?.trim() || `${employee.first_name ?? ''} ${employee.last_name ?? ''}`.trim();

  return {
    employee: {
      id: employee.id,
      code: employee.employee_code,
      name,
      branch: employee.branches?.company_name?.trim() || employee.branches?.name || null,
      contract_type: employee.contract_type,
      hiring_status: employee.hiring_status,
      status: employee.status,
      join_date: toDateOnly(snapshot.employee.join_date),
      confirmed_at: toDateOnly(confirmation.date),
      confirmed_source: confirmation.source,
      exit_date: toDateOnly(snapshot.employee.last_working_day),
      annual_leave_days: employee.annual_leave_days,
    },
    policy: {
      leave_type: resolved.type.name,
      version: storedUpdatedAt ? `Saved ${storedUpdatedAt.toISOString().slice(0, 10)}` : 'New leave type',
      saved_on: storedUpdatedAt ? storedUpdatedAt.toISOString().slice(0, 10) : null,
      is_draft: input.policyConfig !== undefined,
      partial_month_method: resolved.policy.partial_month_method,
      annual_allowance: snapshot.annualAllowance,
      monthly_entitlement: snapshot.monthlyEntitlement,
      entitlement_source: resolved.policy.monthly_entitlement_source,
      rounding: `${resolved.policy.rounding_method} (${resolved.policy.rounding_precision} dp)`,
      rounding_method: resolved.policy.rounding_method,
      rounding_precision: resolved.policy.rounding_precision,
      require_probation_confirmation: resolved.policy.require_probation_confirmation,
      retroactive_probation_accrual: resolved.policy.retroactive_probation_accrual,
      probation_early_exit: resolved.policy.probation_early_exit,
    },
    year: snapshot.year,
    as_of: snapshot.asOf,
    status: accrual?.status ?? 'credited',
    contract_eligible: accrual?.eligible ?? true,
    months: [
      ...(showPreviousMonths && carry ? presentMonths(carry.fromYear, carry.accrual.pendingMonths, 'pending') : []),
      ...presentMonths(snapshot.year, accrual?.months ?? [], 'credited'),
      ...presentMonths(snapshot.year, accrual?.pendingMonths ?? [], 'pending'),
    ].sort((a, b) => a.year - b.year || a.month - b.month),
    carry_forward: carry
      ? {
          from_year: carry.fromYear,
          carried_in_previous_year: carry.carriedIntoPreviousYear,
          earned: carry.earned,
          seniority: carry.seniority,
          used: carry.used,
          year_end_balance: carry.yearEndBalance,
          carried: carry.carried,
          forfeited: carry.forfeited,
          pending: carry.pending,
          max_days: resolved.policy.max_carry_over_days,
          min_balance: resolved.policy.carry_over_min_balance,
          expires_on: snapshot.balance.carryExpiryDate,
        }
      : null,
    totals: {
      credited: accrual?.days ?? snapshot.entitlement,
      pending: accrual?.pendingDays ?? 0,
      seniority: snapshot.seniorityDays,
      entitlement: snapshot.entitlement,
      carried_in: snapshot.carriedIn,
      carried_in_pending: snapshot.pendingCarriedIn,
      used: snapshot.usedDays,
      available: snapshot.balance.available,
    },
  };
}
