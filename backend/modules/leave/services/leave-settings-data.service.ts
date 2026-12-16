import { prisma } from '../../../config/database.js';
import type { Prisma } from '@prisma/client';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { cacheService } from '../../../services/cache.service.js';
import {
  isMissingColumnError,
  LEAVE_TYPE_BASE_SELECT,
  readTypePolicyConfigs,
  writeTypePolicyConfig,
  type LeaveTypePolicyConfig,
} from '../policies/leave-type-policy-config.js';

export type LeaveTypeSettingsInput = {
  id?: string; code: string; name: string; period_type: 'daily' | 'hourly'; rate: number; allow_compensatory: boolean;
  is_unpaid: boolean; eligible_for: 'both' | 'male' | 'female'; excluded_contract_types: string[]; request_in_advance: boolean;
  require_attachment: boolean; is_active: boolean; default_days?: number; created_at?: string; updated_at?: string;
  color?: string | null; short_code?: string | null;
  policy_config?: Partial<LeaveTypePolicyConfig>;
};
const RULE_COLUMNS_WITHOUT_ENTITLEMENTS = {
  id: true, code: true, name: true, leave_type_codes: true, total_employee: true, remark: true,
  status: true, target_criteria: true, created_at: true, updated_at: true,
} as const;

export type LeaveRuleInput = {
  id: string; code: string; name: string; leave_type_codes: string[]; total_employee: number; remark: string;
  status: 'Active' | 'Disabled'; target_criteria: Prisma.InputJsonValue; entitlements: Prisma.InputJsonValue;
};

type TypeStyle = { color: string | null; short_code: string | null };

export async function readTypeColors(ids: string[]): Promise<Map<string, TypeStyle>> {
  if (!ids.length) return new Map();
  try {
    const rows = await prisma.$queryRaw<Array<{ id: string; color: string | null; short_code: string | null }>>`
      SELECT id::text AS id, color, short_code FROM public.leave_types WHERE id = ANY(${ids}::uuid[])`;
    return new Map(rows.map((row) => [row.id, { color: row.color, short_code: row.short_code }]));
  } catch (error) {
    if (!isMissingColumnError(error)) throw error;
    return new Map();
  }
}

async function writeTypeStyle(id: string, color?: string | null, short_code?: string | null): Promise<TypeStyle | null> {
  if (color === undefined && short_code === undefined) return null;
  const nextColor = color === undefined ? null : color;
  const nextShort = short_code === undefined ? null : short_code;
  try {
    const rows = await prisma.$queryRaw<TypeStyle[]>`
      UPDATE public.leave_types
      SET color = COALESCE(${nextColor}::text, color),
          short_code = COALESCE(${nextShort}::text, short_code, upper(code))
      WHERE id = ${id}::uuid
      RETURNING color, short_code`;
    return rows[0] ?? null;
  } catch (error) {
    if (isMissingColumnError(error)) return null;
    throw error;
  }
}

export class LeaveSettingsDataService {
  async listTypes() {
    const rows = await prisma.leave_types.findMany({
      select: LEAVE_TYPE_BASE_SELECT,
      orderBy: { created_at: 'asc' },
    });
    const [colors, configs] = await Promise.all([
      readTypeColors(rows.map((row) => row.id)),
      readTypePolicyConfigs(rows.map((row) => ({ id: row.id, code: row.code }))),
    ]);
    return rows.map((row) => ({
      ...row,
      rate: Number(row.rate),
      color: colors.get(row.id)?.color ?? null,
      short_code: colors.get(row.id)?.short_code ?? null,
      policy_config: configs.get(row.id),
    }));
  }
  async saveType(input: LeaveTypeSettingsInput) {
    const {
      id,
      default_days: _days,
      created_at: _created,
      updated_at: _updated,
      color,
      short_code,
      policy_config,
      ...data
    } = input;
    const row = id
      ? await prisma.leave_types.upsert({
          where: { id },
          create: { id, ...data },
          update: { ...data, updated_at: new Date() },
          select: LEAVE_TYPE_BASE_SELECT,
        })
      : await prisma.leave_types.create({ data, select: LEAVE_TYPE_BASE_SELECT });
    const [styled, savedConfig] = await Promise.all([
      writeTypeStyle(row.id, color, short_code),
      writeTypePolicyConfig(row.id, row.code, policy_config),
    ]);
    cacheService.invalidatePrefix('ref:leave_types');
    cacheService.invalidatePrefix('http:');
    return {
      ...row,
      rate: Number(row.rate),
      color: styled?.color ?? null,
      short_code: styled?.short_code ?? null,
      policy_config: savedConfig,
    };
  }
  listPolicies() { return prisma.leave_type_policies.findMany({ select: { type: true, default_days: true } }); }
  async listRules() {
    try {
      return await prisma.leave_entitlement_rules.findMany({ orderBy: { created_at: 'asc' } });
    } catch (error) {
      if (!isMissingColumnError(error)) throw error;
      const rows = await prisma.leave_entitlement_rules.findMany({ orderBy: { created_at: 'asc' }, select: RULE_COLUMNS_WITHOUT_ENTITLEMENTS });
      return rows.map((row) => ({ ...row, entitlements: [] }));
    }
  }
  async saveRule(input: LeaveRuleInput) {
    const { id, ...data } = input;
    try {
      return await prisma.leave_entitlement_rules.upsert({ where: { id }, create: { id, ...data }, update: { ...data, updated_at: new Date() } });
    } catch (error) {
      if (!isMissingColumnError(error)) throw error;
      const { entitlements, ...rest } = data;
      if (Array.isArray(entitlements) && entitlements.length > 0) {
        throw new ValidationError('Entitlement settings cannot be saved until the database migration 20261216100000_leave_entitlement_rule_entitlements is applied.');
      }
      const row = await prisma.leave_entitlement_rules.upsert({
        where: { id },
        create: { id, ...rest },
        update: { ...rest, updated_at: new Date() },
        select: RULE_COLUMNS_WITHOUT_ENTITLEMENTS,
      });
      return { ...row, entitlements: [] };
    }
  }
  async toggleRule(id: string) {
    const current = await prisma.leave_entitlement_rules.findUnique({ where: { id }, select: { status: true } });
    if (!current) throw new NotFoundError('Entitlement rule not found');
    return prisma.leave_entitlement_rules.update({ where: { id }, data: { status: current.status === 'Active' ? 'Disabled' : 'Active', updated_at: new Date() }, select: RULE_COLUMNS_WITHOUT_ENTITLEMENTS });
  }
  async deleteRule(id: string) {
    const result = await prisma.leave_entitlement_rules.deleteMany({ where: { id } });
    if (!result.count) throw new NotFoundError('Entitlement rule not found');
  }
}
export const leaveSettingsDataService = new LeaveSettingsDataService();
