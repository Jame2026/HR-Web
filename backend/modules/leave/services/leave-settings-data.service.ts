import { prisma } from '../../../config/database.js';
import type { Prisma } from '@prisma/client';
import { NotFoundError } from '../../../utils/http-error.js';
import { cacheService } from '../../../services/cache.service.js';

export type LeaveTypeSettingsInput = {
  id?: string; code: string; name: string; period_type: 'daily' | 'hourly'; rate: number; allow_compensatory: boolean;
  is_unpaid: boolean; eligible_for: 'both' | 'male' | 'female'; excluded_contract_types: string[]; request_in_advance: boolean;
  require_attachment: boolean; is_active: boolean; default_days?: number; created_at?: string; updated_at?: string;
};
export type LeaveRuleInput = {
  id: string; code: string; name: string; leave_type_codes: string[]; total_employee: number; remark: string;
  status: 'Active' | 'Disabled'; target_criteria: Prisma.InputJsonValue;
};

export class LeaveSettingsDataService {
  async listTypes() { return (await prisma.leave_types.findMany({ orderBy: { created_at: 'asc' } })).map((row) => ({ ...row, rate: Number(row.rate) })); }
  async saveType(input: LeaveTypeSettingsInput) {
    const { id, default_days: _days, created_at: _created, updated_at: _updated, ...data } = input;
    const row = id
      ? await prisma.leave_types.upsert({ where: { id }, create: { id, ...data }, update: { ...data, updated_at: new Date() } })
      : await prisma.leave_types.create({ data });
    cacheService.invalidatePrefix('ref:leave_types');
    cacheService.invalidatePrefix('http:');
    return { ...row, rate: Number(row.rate) };
  }
  listPolicies() { return prisma.leave_type_policies.findMany({ select: { type: true, default_days: true } }); }
  listRules() { return prisma.leave_entitlement_rules.findMany({ orderBy: { created_at: 'asc' } }); }
  saveRule(input: LeaveRuleInput) {
    const { id, ...data } = input;
    return prisma.leave_entitlement_rules.upsert({ where: { id }, create: { id, ...data }, update: { ...data, updated_at: new Date() } });
  }
  async toggleRule(id: string) {
    const current = await prisma.leave_entitlement_rules.findUnique({ where: { id }, select: { status: true } });
    if (!current) throw new NotFoundError('Entitlement rule not found');
    return prisma.leave_entitlement_rules.update({ where: { id }, data: { status: current.status === 'Active' ? 'Disabled' : 'Active', updated_at: new Date() } });
  }
  async deleteRule(id: string) {
    const result = await prisma.leave_entitlement_rules.deleteMany({ where: { id } });
    if (!result.count) throw new NotFoundError('Entitlement rule not found');
  }
}
export const leaveSettingsDataService = new LeaveSettingsDataService();
