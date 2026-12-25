import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { ValidationError } from '../../../utils/http-error.js';
import {
  MONTHLY_ENTITLEMENT_SOURCES,
  PARTIAL_MONTH_METHODS,
  PROBATION_EARLY_EXIT_TREATMENTS,
  ROUNDING_METHODS,
  cloneDefaultPartialMonthRules,
  normalizePartialMonthRules,
  partialMonthRuleSchema,
  validatePartialMonthRules,
  type MonthlyEntitlementSource,
  type PartialMonthMethod,
  type PartialMonthRule,
  type ProbationEarlyExitTreatment,
  type RoundingMethod,
} from './leave-prorate-rules.js';

export type LeaveBalanceType = 'annual' | 'monthly';
export type ProrateTemplate = 'actual_shift' | 'actual_calendar' | 'manual';
export type ActualWorkingDayMode = 'actual_shift' | 'actual_calendar';
export type MonthlyProrateEarning = 'monthly_entitle' | 'use_actual' | 'use_manual';
export type CarryOverExpireType = 'specific_month' | 'never';
export type WorkingWeek = number[];

export const WORKING_DAY_WEIGHTS = [0, 0.5, 1] as const;
export const DEFAULT_WORKING_WEEK: WorkingWeek = [0, 1, 1, 1, 1, 1, 0];

export interface AdvanceNoticeRule {
  from_days: number;
  to_days: number;
  business_days: number;
}

export interface AttachmentRule {
  from_days: number;
  to_days: number;
}

export interface LeaveOption {
  id: string;
  name: string;
  name_km?: string;
  days: number;
}

export interface LeaveTypePolicyConfig {
  allow_negative_balance: boolean;
  balance_type: LeaveBalanceType;
  allow_prorate: boolean;
  excluded_entitlement_contract_types: string[];
  is_yearly_entitlement: boolean;
  prorate_template: ProrateTemplate;
  prorate_manual_days: number;
  actual_working_day_mode: ActualWorkingDayMode;
  working_week: WorkingWeek;
  monthly_prorate_from_day: number;
  monthly_prorate_to_day: number;
  monthly_prorate_earning: MonthlyProrateEarning;
  allow_carry_over: boolean;
  max_carry_over_days: number;
  carry_over_min_balance: number;
  carry_over_expire_type: CarryOverExpireType;
  carry_over_expire_months: number;
  eligible_entitlement_contract_types: string[];
  monthly_entitlement_source: MonthlyEntitlementSource;
  fixed_monthly_entitlement_days: number;
  partial_month_method: PartialMonthMethod;
  partial_month_rules: PartialMonthRule[];
  rounding_precision: number;
  rounding_method: RoundingMethod;
  require_probation_confirmation: boolean;
  probation_length_months: number;
  advance_notice_rules: AdvanceNoticeRule[];
  attachment_rules: AttachmentRule[];
  retroactive_probation_accrual: boolean;
  probation_early_exit: ProbationEarlyExitTreatment;
  seniority_enabled: boolean;
  seniority_every_years: number;
  seniority_extra_days: number;
  leave_options: LeaveOption[] | null;
}

export const leaveTypePolicyConfigSchema = z.object({
  allow_negative_balance: z.boolean().optional(),
  balance_type: z.enum(['annual', 'monthly']).optional(),
  allow_prorate: z.boolean().optional(),
  excluded_entitlement_contract_types: z.array(z.string().trim().max(100)).max(100).optional(),
  is_yearly_entitlement: z.boolean().optional(),
  prorate_template: z.enum(['actual_shift', 'actual_calendar', 'manual']).optional(),
  prorate_manual_days: z.number().int().min(1).max(31).optional(),
  actual_working_day_mode: z.enum(['actual_shift', 'actual_calendar']).optional(),
  working_week: z.array(z.union([z.literal(0), z.literal(0.5), z.literal(1)])).length(7).optional(),
  monthly_prorate_from_day: z.number().int().min(1).max(31).optional(),
  monthly_prorate_to_day: z.number().int().min(1).max(31).optional(),
  monthly_prorate_earning: z.enum(['monthly_entitle', 'use_actual', 'use_manual']).optional(),
  allow_carry_over: z.boolean().optional(),
  max_carry_over_days: z.number().min(0).max(365).optional(),
  carry_over_min_balance: z.number().min(0).max(365).optional(),
  carry_over_expire_type: z.enum(['specific_month', 'never']).optional(),
  carry_over_expire_months: z.number().int().min(0).max(24).optional(),
  eligible_entitlement_contract_types: z.array(z.string().trim().max(100)).max(100).optional(),
  monthly_entitlement_source: z.enum(MONTHLY_ENTITLEMENT_SOURCES).optional(),
  fixed_monthly_entitlement_days: z.number().min(0).max(31).optional(),
  partial_month_method: z.enum(PARTIAL_MONTH_METHODS).optional(),
  partial_month_rules: z.array(partialMonthRuleSchema).max(50).optional(),
  rounding_precision: z.number().int().min(0).max(2).optional(),
  rounding_method: z.enum(ROUNDING_METHODS).optional(),
  require_probation_confirmation: z.boolean().optional(),
  probation_length_months: z.number().int().min(0).max(24).optional(),
  advance_notice_rules: z
    .array(z.object({ from_days: z.number().min(0).max(366), to_days: z.number().min(0).max(366), business_days: z.number().int().min(0).max(365) }).strict())
    .max(20)
    .optional(),
  attachment_rules: z
    .array(z.object({ from_days: z.number().min(0).max(366), to_days: z.number().min(0).max(366) }).strict())
    .max(20)
    .optional(),
  retroactive_probation_accrual: z.boolean().optional(),
  probation_early_exit: z.enum(PROBATION_EARLY_EXIT_TREATMENTS).optional(),
  seniority_enabled: z.boolean().optional(),
  seniority_every_years: z.number().int().min(1).max(50).optional(),
  seniority_extra_days: z.number().min(0).max(31).optional(),
  leave_options: z
    .array(z.object({
      id: z.string().trim().min(1).max(60),
      name: z.string().trim().min(1).max(200),
      name_km: z.string().trim().max(200).optional(),
      days: z.number().int().min(0).max(366),
    }).strict())
    .max(30)
    .refine((items) => new Set(items.map((item) => item.name.toLowerCase())).size === items.length, { message: 'Each option name can only be used once' })
    .nullable()
    .optional(),
}).strict();

export function partialMonthRuleIssues(config: Partial<LeaveTypePolicyConfig>): string[] {
  if (!config.partial_month_rules) return [];
  return validatePartialMonthRules(config.partial_month_rules, {
    requireCoverage: config.partial_month_method === 'earning_rules' && config.allow_prorate !== false,
  }).errors;
}

const SETTINGS_KEY = 'leave_type_policy_configs';

function isAnnualLeaveKey(codeOrName: string): boolean {
  const normalized = codeOrName.trim().toLowerCase();
  return normalized === 'al' || normalized === 'annual' || normalized.includes('annual leave');
}

export function defaultLeaveTypePolicyConfig(codeOrName: string): LeaveTypePolicyConfig {
  const isAnnual = isAnnualLeaveKey(codeOrName);
  return {
    allow_negative_balance: false,
    balance_type: 'annual',
    allow_prorate: isAnnual,
    excluded_entitlement_contract_types: [],
    is_yearly_entitlement: true,
    prorate_template: 'actual_calendar',
    prorate_manual_days: 26,
    actual_working_day_mode: 'actual_calendar',
    working_week: [...DEFAULT_WORKING_WEEK],
    monthly_prorate_from_day: 1,
    monthly_prorate_to_day: 31,
    monthly_prorate_earning: 'monthly_entitle',
    allow_carry_over: isAnnual,
    max_carry_over_days: isAnnual ? 6 : 0,
    carry_over_min_balance: 0,
    carry_over_expire_type: isAnnual ? 'specific_month' : 'never',
    carry_over_expire_months: isAnnual ? 3 : 0,
    eligible_entitlement_contract_types: [],
    monthly_entitlement_source: 'employee_allowance',
    fixed_monthly_entitlement_days: 1.5,
    partial_month_method: 'proportional',
    partial_month_rules: cloneDefaultPartialMonthRules(),
    rounding_precision: 1,
    rounding_method: 'nearest',
    require_probation_confirmation: false,
    probation_length_months: 0,
    advance_notice_rules: [],
    attachment_rules: [],
    retroactive_probation_accrual: true,
    probation_early_exit: 'forfeit',
    seniority_enabled: isAnnual,
    seniority_every_years: 3,
    seniority_extra_days: 1,
    leave_options: null,
  };
}

function uniqueTrimmed(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  return [...new Set(raw.map((item) => String(item).trim()).filter(Boolean))];
}

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function clampDecimal(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

export function normalizeWorkingWeek(value: unknown, fallback: WorkingWeek = DEFAULT_WORKING_WEEK): WorkingWeek {
  if (!Array.isArray(value) || value.length !== 7) return [...fallback];
  const week = value.map((day) => {
    const num = Number(day);
    return (WORKING_DAY_WEIGHTS as readonly number[]).includes(num) ? num : 0;
  });
  return week.some((day) => day > 0) ? week : [...fallback];
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function clampNonNegative(value: unknown, fallback: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(0, Math.round(num * 10) / 10));
}

function normalizeRangeRules<T extends { from_days: number; to_days: number }>(
  value: unknown,
  fallback: T[],
  extra: (item: Record<string, unknown>) => Omit<T, 'from_days' | 'to_days'>,
): T[] {
  if (!Array.isArray(value)) return fallback.map((rule) => ({ ...rule }));
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .slice(0, 20)
    .map((item) => {
      const from = clampNonNegative(item.from_days, 0, 366);
      const to = clampNonNegative(item.to_days, 0, 366);
      return { from_days: from, to_days: to > 0 && to < from ? from : to, ...extra(item) } as T;
    });
}

function normalizeLeaveOptions(value: unknown): LeaveOption[] | null {
  if (!Array.isArray(value)) return null;
  return value
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      id: String(item.id ?? '').trim(),
      name: String(item.name ?? '').trim(),
      ...(typeof item.name_km === 'string' ? { name_km: item.name_km.trim() } : {}),
      days: clampInt(item.days, 0, 0, 366),
    }))
    .filter((item) => item.id && item.name)
    .slice(0, 30);
}

export function findRangeRule<T extends { from_days: number; to_days: number }>(rules: readonly T[], days: number): T | null {
  return rules.find((rule) => days >= rule.from_days && (rule.to_days === 0 || days <= rule.to_days)) ?? null;
}

function parseJsonObject(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

export function normalizeLeaveTypePolicyConfig(codeOrName: string, raw: unknown): LeaveTypePolicyConfig {
  const base = defaultLeaveTypePolicyConfig(codeOrName);
  const patch = parseJsonObject(raw);
  const fromDay = clampInt(patch.monthly_prorate_from_day, base.monthly_prorate_from_day, 1, 31);
  const toDay = Math.max(fromDay, clampInt(patch.monthly_prorate_to_day, base.monthly_prorate_to_day, 1, 31));
  const contracts = uniqueTrimmed(patch.excluded_entitlement_contract_types, base.excluded_entitlement_contract_types);
  const prorateTemplate: ProrateTemplate = patch.prorate_template === 'actual_shift' || patch.prorate_template === 'actual_calendar' || patch.prorate_template === 'manual'
    ? patch.prorate_template
    : base.prorate_template;
  const savedWorkedMode: ActualWorkingDayMode = patch.actual_working_day_mode === 'actual_shift' || patch.actual_working_day_mode === 'actual_calendar'
    ? patch.actual_working_day_mode
    : base.actual_working_day_mode;

  return {
    allow_negative_balance: typeof patch.allow_negative_balance === 'boolean' ? patch.allow_negative_balance : base.allow_negative_balance,
    balance_type: patch.balance_type === 'monthly' || patch.balance_type === 'annual' ? patch.balance_type : base.balance_type,
    allow_prorate: typeof patch.allow_prorate === 'boolean' ? patch.allow_prorate : base.allow_prorate,
    excluded_entitlement_contract_types: contracts,
    is_yearly_entitlement: true,
    prorate_template: prorateTemplate,
    prorate_manual_days: clampInt(patch.prorate_manual_days, base.prorate_manual_days, 1, 31),
    actual_working_day_mode: prorateTemplate === 'manual' ? savedWorkedMode : prorateTemplate,
    working_week: normalizeWorkingWeek(patch.working_week, base.working_week),
    monthly_prorate_from_day: fromDay,
    monthly_prorate_to_day: toDay,
    monthly_prorate_earning: patch.monthly_prorate_earning === 'monthly_entitle' || patch.monthly_prorate_earning === 'use_actual' || patch.monthly_prorate_earning === 'use_manual'
      ? patch.monthly_prorate_earning
      : base.monthly_prorate_earning,
    allow_carry_over: typeof patch.allow_carry_over === 'boolean' ? patch.allow_carry_over : base.allow_carry_over,
    max_carry_over_days: clampNonNegative(patch.max_carry_over_days, base.max_carry_over_days, 365),
    carry_over_min_balance: clampNonNegative(patch.carry_over_min_balance, base.carry_over_min_balance, 365),
    carry_over_expire_type: patch.carry_over_expire_type === 'specific_month' || patch.carry_over_expire_type === 'never'
      ? patch.carry_over_expire_type
      : base.carry_over_expire_type,
    carry_over_expire_months: clampInt(patch.carry_over_expire_months, base.carry_over_expire_months, 0, 24),
    eligible_entitlement_contract_types: uniqueTrimmed(patch.eligible_entitlement_contract_types, base.eligible_entitlement_contract_types),
    monthly_entitlement_source: pickEnum(patch.monthly_entitlement_source, MONTHLY_ENTITLEMENT_SOURCES, base.monthly_entitlement_source),
    fixed_monthly_entitlement_days: clampDecimal(patch.fixed_monthly_entitlement_days, base.fixed_monthly_entitlement_days, 0, 31),
    partial_month_method: pickEnum(patch.partial_month_method, PARTIAL_MONTH_METHODS, base.partial_month_method),
    partial_month_rules: normalizePartialMonthRules(patch.partial_month_rules, base.partial_month_rules),
    rounding_precision: clampInt(patch.rounding_precision, base.rounding_precision, 0, 2),
    rounding_method: pickEnum(patch.rounding_method, ROUNDING_METHODS, base.rounding_method),
    require_probation_confirmation: typeof patch.require_probation_confirmation === 'boolean' ? patch.require_probation_confirmation : base.require_probation_confirmation,
    probation_length_months: clampInt(patch.probation_length_months, base.probation_length_months, 0, 24),
    advance_notice_rules: normalizeRangeRules(patch.advance_notice_rules, base.advance_notice_rules, (item) => ({
      business_days: clampInt(item.business_days, 0, 0, 365),
    })),
    attachment_rules: normalizeRangeRules(patch.attachment_rules, base.attachment_rules, () => ({})),
    retroactive_probation_accrual: typeof patch.retroactive_probation_accrual === 'boolean' ? patch.retroactive_probation_accrual : base.retroactive_probation_accrual,
    probation_early_exit: pickEnum(patch.probation_early_exit, PROBATION_EARLY_EXIT_TREATMENTS, base.probation_early_exit),
    seniority_enabled: typeof patch.seniority_enabled === 'boolean' ? patch.seniority_enabled : base.seniority_enabled,
    seniority_every_years: clampInt(patch.seniority_every_years, base.seniority_every_years, 1, 50),
    seniority_extra_days: clampDecimal(patch.seniority_extra_days, base.seniority_extra_days, 0, 31),
    leave_options: normalizeLeaveOptions(patch.leave_options),
  };
}

export const LEAVE_TYPE_BASE_SELECT = {
  id: true,
  code: true,
  name: true,
  period_type: true,
  rate: true,
  allow_compensatory: true,
  is_unpaid: true,
  eligible_for: true,
  excluded_contract_types: true,
  request_in_advance: true,
  require_attachment: true,
  is_active: true,
  created_at: true,
  updated_at: true,
} as const;

export function isMissingColumnError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const err = error as {
    code?: unknown;
    message?: unknown;
    meta?: { code?: unknown; message?: unknown; driverAdapterError?: { cause?: { code?: unknown } } };
  };
  if (err.code === '42703' || err.code === 'P2022') return true;
  if (err.meta?.code === '42703' || err.meta?.driverAdapterError?.cause?.code === '42703') return true;
  const metaMsg = typeof err.meta?.message === 'string' ? err.meta.message : '';
  const msg = typeof err.message === 'string' ? err.message : '';
  return err.code === 'P2010' && (/42703/.test(metaMsg) || /does not exist/i.test(metaMsg) || /does not exist/i.test(msg));
}

async function readFallbackPolicyMap(): Promise<Record<string, unknown>> {
  const row = await prisma.system_settings.findUnique({ where: { key: SETTINGS_KEY }, select: { value: true } });
  return parseJsonObject(row?.value);
}

async function writeFallbackPolicyMap(id: string, config: LeaveTypePolicyConfig): Promise<void> {
  const existing = await readFallbackPolicyMap();
  const next = { ...existing, [id]: config };
  await prisma.system_settings.upsert({
    where: { key: SETTINGS_KEY },
    create: { key: SETTINGS_KEY, value: JSON.stringify(next) },
    update: { value: JSON.stringify(next), updated_at: new Date() },
  });
}

export async function readTypePolicyConfigs(
  types: Array<{ id: string; code: string }>,
): Promise<Map<string, LeaveTypePolicyConfig>> {
  const map = new Map<string, LeaveTypePolicyConfig>();
  if (types.length === 0) return map;

  const ids = types.map((t) => t.id);
  let fallbackLoaded: Record<string, unknown> | null = null;
  try {
    const rows = await prisma.$queryRaw<Array<{ id: string; policy_config: unknown }>>`
      SELECT id::text AS id, policy_config FROM public.leave_types WHERE id = ANY(${ids}::uuid[])`;
    const byId = new Map(rows.map((row) => [row.id, row.policy_config]));
    for (const type of types) {
      map.set(type.id, normalizeLeaveTypePolicyConfig(type.code, byId.get(type.id)));
    }
    return map;
  } catch (error) {
    if (!isMissingColumnError(error)) throw error;
    fallbackLoaded = await readFallbackPolicyMap();
  }

  for (const type of types) {
    map.set(type.id, normalizeLeaveTypePolicyConfig(type.code, fallbackLoaded?.[type.id]));
  }
  return map;
}

export async function writeTypePolicyConfig(
  id: string,
  code: string,
  config?: Partial<LeaveTypePolicyConfig>,
): Promise<LeaveTypePolicyConfig> {
  const current = (await readTypePolicyConfigs([{ id, code }])).get(id) ?? defaultLeaveTypePolicyConfig(code);
  const normalized = config ? normalizeLeaveTypePolicyConfig(code, { ...current, ...config }) : current;
  if (!config) return normalized;
  const ruleIssues = partialMonthRuleIssues(normalized);
  if (ruleIssues.length > 0) {
    throw new ValidationError('Invalid partial-month earning rules', { partial_month_rules: ruleIssues });
  }

  try {
    await prisma.$executeRaw`
      UPDATE public.leave_types
      SET policy_config = ${JSON.stringify(normalized)}::jsonb, updated_at = now()
      WHERE id = ${id}::uuid`;
  } catch (error) {
    if (!isMissingColumnError(error)) throw error;
    await writeFallbackPolicyMap(id, normalized);
  }
  return normalized;
}
