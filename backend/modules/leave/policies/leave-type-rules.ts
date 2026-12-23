import { prisma } from '../../../config/database.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { findRangeRule, normalizeLeaveTypePolicyConfig } from './leave-type-policy-config.js';

const SLUG_CODES: Record<string, string[]> = {
  annual: ['AL'], sick: ['SL'], unpaid: ['UL', 'UP'], compensatory: ['CL'], maternity: ['ML'],
  special: ['SP'], paternity: ['PL'], bereavement: ['BL'], study: ['STL'],
};
const RESERVED_REASON_MARKERS = /\[(?:Stage:|Voided by|Cancelled by)[^\]]*\]/gi;
const DAY_MS = 24 * 60 * 60 * 1000;

type LeaveTypeRow = { code: string; name: string; is_active: boolean; eligible_for: string; excluded_contract_types: string[]; request_in_advance: boolean };
type AdvanceNoticeType = Pick<LeaveTypeRow, 'code' | 'name' | 'request_in_advance'> & { rate: unknown; policy_config: unknown };
type LeaveEmployee = { gender: string | null; contract_type: string | null; employment_type?: string | null; employee_level?: string | null; hiring_status?: string | null; status?: string | null };

const CONTRACT_FAMILY_TOKENS: ReadonlyArray<readonly string[]> = [
  ['probation', 'probationary'],
  ['intern', 'internship', 'trainee'],
  ['udc', 'permanent', 'unfixed'],
  ['fdc', 'fixed duration'],
  ['part-time', 'part time', 'parttime'],
  ['apprentice'],
];

function matchesContractFamily(excluded: string, candidate: string): boolean {
  const normExcluded = excluded.replace(/[\s-]+/g, ' ');
  const normCandidate = candidate.replace(/[\s-]+/g, ' ');
  return CONTRACT_FAMILY_TOKENS.some((family) =>
    family.some((token) => normExcluded.includes(token)) &&
    family.some((token) => normCandidate.includes(token)),
  );
}

export function isContractTypeExcluded(
  excludedContractTypes: readonly string[] | null | undefined,
  employee: { contract_type?: string | null; employment_type?: string | null; employee_level?: string | null; hiring_status?: string | null; status?: string | null },
): boolean {
  if (!excludedContractTypes?.length) return false;
  const states = [employee.hiring_status, employee.status].map((value) => value?.trim().toLowerCase() ?? '');
  const isOnProbationOrInternship = states.some((state) => state === 'probation' || state === 'intern' || state === 'internship');
  const candidates = [employee.contract_type, employee.employment_type, ...(isOnProbationOrInternship ? [employee.employee_level] : [])]
    .map((value) => value?.trim().toLowerCase() ?? '')
    .filter(Boolean);
  if (!candidates.length) return false;

  return excludedContractTypes.some((rawExcluded) => {
    const excluded = rawExcluded.trim().toLowerCase();
    if (!excluded) return false;
    return candidates.some(
      (candidate) =>
        candidate === excluded ||
        matchesContractFamily(excluded, candidate) ||
        (excluded.length >= 4 && candidate.includes(excluded)),
    );
  });
}

export function codesForLeaveType(value: string) {
  const key = value.trim().toLowerCase();
  return SLUG_CODES[key] ?? [value.trim().toUpperCase()];
}

export function followsWorkSchedule(value: string) {
  return !/maternity/i.test(value) && !codesForLeaveType(value).includes('ML');
}

export async function findConfiguredLeaveType(value: string) {
  const codes = codesForLeaveType(value);
  const types = await prisma.leave_types.findMany({
    where: { code: { in: codes, mode: 'insensitive' } },
    select: { code: true, name: true, is_active: true, eligible_for: true, excluded_contract_types: true, request_in_advance: true, rate: true, policy_config: true },
  });
  return types.find((type) => type.is_active) ?? types[0] ?? null;
}

export function todayInPhnomPenh() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh' }).format(new Date());
}

export function assertLeaveTypeAllowed(type: LeaveTypeRow | null, employee: LeaveEmployee): asserts type is LeaveTypeRow {
  if (!type) throw new ValidationError('Unknown leave type');
  if (!type.is_active) throw new ValidationError(`${type.name} is not available`);
  const gender = employee.gender?.trim().toLowerCase();
  if (type.eligible_for !== 'both' && gender && ['male', 'female'].includes(gender) && gender !== type.eligible_for) {
    throw new ForbiddenError(`${type.name} is only available to ${type.eligible_for} employees`);
  }
  if (isContractTypeExcluded(type.excluded_contract_types, employee)) {
    throw new ForbiddenError(`${type.name} is not available for this contract type`);
  }
}

export function earliestAdvanceStart(today: string, businessDays: number, week: readonly number[]): string {
  const date = new Date(`${today}T00:00:00Z`);
  let counted = 0;
  let guard = 0;
  while (counted < businessDays && guard < 3700) {
    date.setUTCDate(date.getUTCDate() + 1);
    if ((week[date.getUTCDay()] ?? 0) > 0) counted += 1;
    guard += 1;
  }
  return date.toISOString().slice(0, 10);
}

export function requiredAdvanceNotice(type: AdvanceNoticeType, days: number): { businessDays: number; deductedDays: number } | null {
  if (!type.request_in_advance) return null;
  const policy = normalizeLeaveTypePolicyConfig(type.code || type.name, type.policy_config);
  const rate = Number(type.rate);
  const deductedDays = Math.round(days * (Number.isFinite(rate) && rate > 0 ? rate : 1) * 100) / 100;
  if (!policy.advance_notice_rules.length) return { businessDays: 0, deductedDays };
  const rule = findRangeRule(policy.advance_notice_rules, deductedDays);
  return rule ? { businessDays: rule.business_days, deductedDays } : null;
}

export function assertAdvanceNotice(
  type: AdvanceNoticeType | null,
  options: { ownRequest: boolean; startDate: string; days: number; today?: string },
) {
  if (!type || !options.ownRequest) return;
  const notice = requiredAdvanceNotice(type, options.days);
  if (!notice) return;
  const policy = normalizeLeaveTypePolicyConfig(type.code || type.name, type.policy_config);
  const earliest = earliestAdvanceStart(options.today ?? todayInPhnomPenh(), notice.businessDays, policy.working_week);
  if (options.startDate.slice(0, 10) >= earliest) return;
  if (notice.businessDays === 0) throw new ForbiddenError(`${type.name} must be requested in advance`);
  throw new ForbiddenError(
    `${type.name} of ${notice.deductedDays} day(s) must be requested at least ${notice.businessDays} business day(s) in advance. The earliest start date is ${earliest}.`,
  );
}

export function inclusiveCalendarDays(startDate: string, endDate: string) {
  const start = Date.parse(`${startDate.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${endDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) throw new ValidationError('Invalid leave dates');
  return Math.round((end - start) / DAY_MS) + 1;
}

export function cleanLeaveReason(reason: string | null | undefined) {
  return (reason ?? '').replace(RESERVED_REASON_MARKERS, '').trim();
}
