import type {
  LeaveEntitlementBand,
  LeaveEntitlementRule,
  LeaveEntitlementTargetType,
} from "../services/leaveEntitlementRuleService";
import { getLeaveTypeSlug } from "../services/leaveSettingsService";

export interface EntitlementTargetEmployee {
  nationality?: string | null;
  contract_type?: string | null;
  department?: string | null;
  start_date?: string | null;
  join_date?: string | null;
}

const TARGET_SPECIFICITY: Record<LeaveEntitlementTargetType, number> = { department: 3, contract: 2, nationality: 1, all: 0 };
const LOCAL_TOKENS = ["khmer", "cambodian", "cambodia", "local"];
const FOREIGN_TOKENS = ["expat", "foreigner", "non-cambodian", "foreign"];

function fieldFor(type: LeaveEntitlementTargetType, emp: EntitlementTargetEmployee): string {
  if (type === "nationality") return (emp.nationality || "Khmer").trim().toLowerCase();
  if (type === "contract") return (emp.contract_type || "").trim().toLowerCase();
  if (type === "department") return (emp.department || "").trim().toLowerCase();
  return "";
}

export function matchesEntitlementTarget(
  type: LeaveEntitlementTargetType,
  values: string[],
  emp: EntitlementTargetEmployee
): boolean {
  if (type === "all") return true;
  const field = fieldFor(type, emp);
  return values.some((raw) => {
    const value = raw.trim().toLowerCase();
    if (!value) return false;
    if (type === "nationality" && FOREIGN_TOKENS.includes(value)) return !LOCAL_TOKENS.includes(field);
    if (type === "nationality" && LOCAL_TOKENS.includes(value)) return LOCAL_TOKENS.includes(field);
    return field === value;
  });
}

export function completedServiceMonths(serviceStart: string | null | undefined, onIso: string): number {
  const startIso = serviceStart?.slice(0, 10);
  if (!startIso || !/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return 0;
  const [startYear, startMonth, startDay] = startIso.split("-").map(Number);
  const [onYear, onMonth, onDay] = onIso.slice(0, 10).split("-").map(Number);
  return Math.max(0, (onYear - startYear) * 12 + (onMonth - startMonth) - (onDay < startDay ? 1 : 0));
}

function settingMatchesLeaveType(settingCode: string, leaveType: string): boolean {
  const code = settingCode.trim().toUpperCase();
  return code === leaveType.trim().toUpperCase() || getLeaveTypeSlug(code) === getLeaveTypeSlug(leaveType);
}

export function pickEntitlementBand(
  rules: LeaveEntitlementRule[],
  leaveType: string,
  emp: EntitlementTargetEmployee,
  onIso: string
): LeaveEntitlementBand | null {
  const serviceMonths = completedServiceMonths(emp.start_date || emp.join_date, onIso);
  const candidates = rules
    .filter((rule) => rule.status === "Active")
    .map((rule) => ({
      rule,
      type: rule.target_criteria?.type ?? "all",
      bands: rule.entitlements?.find((setting) => settingMatchesLeaveType(setting.leave_type_code, leaveType))?.bands ?? [],
    }))
    .filter((candidate) => candidate.bands.length > 0 && matchesEntitlementTarget(candidate.type, candidate.rule.target_criteria?.values ?? [], emp))
    .sort((left, right) =>
      (TARGET_SPECIFICITY[right.type] ?? 0) - (TARGET_SPECIFICITY[left.type] ?? 0)
      || String(left.rule.created_at ?? "").localeCompare(String(right.rule.created_at ?? "")));
  const chosen = candidates[0];
  if (!chosen) return null;
  return chosen.bands.find((band) => band.from_month <= serviceMonths && (band.to_month === 0 || serviceMonths <= band.to_month)) ?? null;
}
