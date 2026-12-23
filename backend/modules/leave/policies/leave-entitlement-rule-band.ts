import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { isMissingColumnError } from './leave-type-policy-config.js';

type RuleDb = Prisma.TransactionClient | typeof prisma;

export interface EntitlementBand {
  from_month: number;
  to_month: number;
  annual_days: number;
  monthly_days: number;
  max_request_monthly: number;
}

export interface EntitlementRuleEmployee {
  nationality: string | null;
  contract_type: string | null;
  department: string | null;
  start_date: Date | null;
  join_date: Date | null;
}

export interface EntitlementRuleRow {
  id: string;
  code: string;
  name: string;
  status: string;
  target_criteria: unknown;
  entitlements: unknown;
  created_at: Date;
}

export interface MatchedEntitlementBand {
  ruleId: string;
  ruleCode: string;
  ruleName: string;
  serviceMonths: number;
  band: EntitlementBand;
}

type TargetType = 'department' | 'contract' | 'nationality' | 'all';

const TARGET_SPECIFICITY: Record<TargetType, number> = { department: 3, contract: 2, nationality: 1, all: 0 };
const LOCAL_TOKENS = ['khmer', 'cambodian', 'cambodia', 'local'];
const FOREIGN_TOKENS = ['expat', 'foreigner', 'non-cambodian', 'foreign'];

function readTarget(raw: unknown): { type: TargetType; values: string[] } {
  const criteria = (raw && typeof raw === 'object' ? raw : {}) as { type?: unknown; values?: unknown };
  const type = typeof criteria.type === 'string' && criteria.type in TARGET_SPECIFICITY ? criteria.type as TargetType : 'all';
  const values = Array.isArray(criteria.values) ? criteria.values.filter((value): value is string => typeof value === 'string') : [];
  return { type, values };
}

function employeeFieldFor(type: TargetType, employee: EntitlementRuleEmployee): string {
  if (type === 'nationality') return (employee.nationality || 'Khmer').trim().toLowerCase();
  if (type === 'contract') return (employee.contract_type || '').trim().toLowerCase();
  if (type === 'department') return (employee.department || '').trim().toLowerCase();
  return '';
}

export function matchesEntitlementTarget(type: TargetType, values: string[], employee: EntitlementRuleEmployee): boolean {
  if (type === 'all') return true;
  const field = employeeFieldFor(type, employee);
  return values.some((raw) => {
    const value = raw.trim().toLowerCase();
    if (!value) return false;
    if (type === 'nationality' && FOREIGN_TOKENS.includes(value)) return !LOCAL_TOKENS.includes(field);
    if (type === 'nationality' && LOCAL_TOKENS.includes(value)) return LOCAL_TOKENS.includes(field);
    return field === value;
  });
}

function nonNegativeNumber(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function bandsForLeaveType(entitlements: unknown, leaveTypeCode: string): EntitlementBand[] | null {
  if (!Array.isArray(entitlements)) return null;
  const wanted = leaveTypeCode.trim().toLowerCase();
  const setting = entitlements.find((item) =>
    item && typeof item === 'object' && String((item as { leave_type_code?: unknown }).leave_type_code ?? '').trim().toLowerCase() === wanted);
  const bands = (setting as { bands?: unknown } | undefined)?.bands;
  if (!Array.isArray(bands) || bands.length === 0) return null;
  return bands.map((band) => ({
    from_month: nonNegativeNumber(band?.from_month),
    to_month: nonNegativeNumber(band?.to_month),
    annual_days: nonNegativeNumber(band?.annual_days),
    monthly_days: nonNegativeNumber(band?.monthly_days),
    max_request_monthly: nonNegativeNumber(band?.max_request_monthly),
  }));
}

export function completedServiceMonths(serviceStart: Date | null, onIso: string): number {
  if (!serviceStart || Number.isNaN(serviceStart.getTime())) return 0;
  const startIso = serviceStart.toISOString().slice(0, 10);
  const [startYear, startMonth, startDay] = startIso.split('-').map(Number);
  const [onYear, onMonth, onDay] = onIso.slice(0, 10).split('-').map(Number);
  const months = (onYear - startYear) * 12 + (onMonth - startMonth) - (onDay < startDay ? 1 : 0);
  return Math.max(0, months);
}

function bandForServiceMonths(bands: EntitlementBand[], months: number): EntitlementBand | null {
  return bands.find((band) => band.from_month <= months && (band.to_month === 0 || months <= band.to_month)) ?? null;
}

export function pickEntitlementBand(
  rules: EntitlementRuleRow[],
  leaveTypeCode: string,
  employee: EntitlementRuleEmployee,
  onIso: string,
): MatchedEntitlementBand | null {
  const serviceMonths = completedServiceMonths(employee.start_date ?? employee.join_date, onIso);
  const candidates = rules
    .filter((rule) => rule.status === 'Active')
    .map((rule) => ({ rule, target: readTarget(rule.target_criteria), bands: bandsForLeaveType(rule.entitlements, leaveTypeCode) }))
    .filter((candidate) => candidate.bands && matchesEntitlementTarget(candidate.target.type, candidate.target.values, employee))
    .sort((left, right) =>
      TARGET_SPECIFICITY[right.target.type] - TARGET_SPECIFICITY[left.target.type]
      || left.rule.created_at.getTime() - right.rule.created_at.getTime());
  const chosen = candidates[0];
  if (!chosen?.bands) return null;
  const band = bandForServiceMonths(chosen.bands, serviceMonths);
  if (!band) return null;
  return { ruleId: chosen.rule.id, ruleCode: chosen.rule.code, ruleName: chosen.rule.name, serviceMonths, band };
}

export async function loadActiveRules(db: RuleDb): Promise<EntitlementRuleRow[]> {
  try {
    return await db.leave_entitlement_rules.findMany({
      where: { status: 'Active' },
      select: { id: true, code: true, name: true, status: true, target_criteria: true, entitlements: true, created_at: true },
    });
  } catch (error) {
    if (isMissingColumnError(error)) return [];
    throw error;
  }
}

export async function findEntitlementBand(
  db: RuleDb,
  leaveTypeCode: string,
  employee: EntitlementRuleEmployee,
  onIso: string,
): Promise<MatchedEntitlementBand | null> {
  return pickEntitlementBand(await loadActiveRules(db), leaveTypeCode, employee, onIso);
}
