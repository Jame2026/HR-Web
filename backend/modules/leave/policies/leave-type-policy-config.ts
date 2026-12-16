import { z } from 'zod';
import { prisma } from '../../../config/database.js';

export type LeaveBalanceType = 'annual' | 'monthly';
export type ProrateTemplate = 'actual_shift' | 'actual_calendar' | 'manual';
export type ActualWorkingDayMode = 'actual_shift' | 'actual_calendar';
export type MonthlyProrateEarning = 'monthly_entitle' | 'use_actual' | 'use_manual';
export type CarryOverExpireType = 'specific_month' | 'never';

export interface LeaveTypePolicyConfig {
  allow_negative_balance: boolean;
  balance_type: LeaveBalanceType;
  allow_prorate: boolean;
  excluded_entitlement_contract_types: string[];
  is_yearly_entitlement: boolean;
  prorate_template: ProrateTemplate;
  prorate_manual_days: number;
  actual_working_day_mode: ActualWorkingDayMode;
  monthly_prorate_from_day: number;
  monthly_prorate_to_day: number;
  monthly_prorate_earning: MonthlyProrateEarning;
  allow_carry_over: boolean;
  max_carry_over_days: number;
  carry_over_min_balance: number;
  carry_over_expire_type: CarryOverExpireType;
  carry_over_expire_months: number;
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
  monthly_prorate_from_day: z.number().int().min(1).max(31).optional(),
  monthly_prorate_to_day: z.number().int().min(1).max(31).optional(),
  monthly_prorate_earning: z.enum(['monthly_entitle', 'use_actual', 'use_manual']).optional(),
  allow_carry_over: z.boolean().optional(),
  max_carry_over_days: z.number().min(0).max(365).optional(),
  carry_over_min_balance: z.number().min(0).max(365).optional(),
  carry_over_expire_type: z.enum(['specific_month', 'never']).optional(),
  carry_over_expire_months: z.number().int().min(0).max(24).optional(),
}).strict();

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
    monthly_prorate_from_day: 1,
    monthly_prorate_to_day: 31,
    monthly_prorate_earning: 'monthly_entitle',
    allow_carry_over: isAnnual,
    max_carry_over_days: isAnnual ? 6 : 0,
    carry_over_min_balance: 0,
    carry_over_expire_type: isAnnual ? 'specific_month' : 'never',
    carry_over_expire_months: isAnnual ? 3 : 0,
  };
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
  const contracts = Array.isArray(patch.excluded_entitlement_contract_types)
    ? [...new Set(patch.excluded_entitlement_contract_types.map((item) => String(item).trim()).filter(Boolean))]
    : base.excluded_entitlement_contract_types;

  return {
    allow_negative_balance: typeof patch.allow_negative_balance === 'boolean' ? patch.allow_negative_balance : base.allow_negative_balance,
    balance_type: patch.balance_type === 'monthly' || patch.balance_type === 'annual' ? patch.balance_type : base.balance_type,
    allow_prorate: typeof patch.allow_prorate === 'boolean' ? patch.allow_prorate : base.allow_prorate,
    excluded_entitlement_contract_types: contracts,
    is_yearly_entitlement: typeof patch.is_yearly_entitlement === 'boolean' ? patch.is_yearly_entitlement : base.is_yearly_entitlement,
    prorate_template: patch.prorate_template === 'actual_shift' || patch.prorate_template === 'actual_calendar' || patch.prorate_template === 'manual'
      ? patch.prorate_template
      : base.prorate_template,
    prorate_manual_days: clampInt(patch.prorate_manual_days, base.prorate_manual_days, 1, 31),
    actual_working_day_mode: patch.actual_working_day_mode === 'actual_shift' || patch.actual_working_day_mode === 'actual_calendar'
      ? patch.actual_working_day_mode
      : base.actual_working_day_mode,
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
