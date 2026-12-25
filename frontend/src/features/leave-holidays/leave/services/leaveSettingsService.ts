import { api } from "@/shared/lib/apiClient";
import {
  cloneDefaultPartialMonthRules,
  type MonthlyEntitlementSource,
  type PartialMonthMethod,
  type PartialMonthRule,
  type ProbationEarlyExitTreatment,
  type RoundingMethod,
} from "../utils/leavePartialMonthRules";

export type {
  MonthlyEntitlementSource,
  PartialMonthMethod,
  PartialMonthRule,
  ProbationEarlyExitTreatment,
  RoundingMethod,
};

export type LeaveBalanceType = "annual" | "monthly";
export type ProrateTemplate = "actual_shift" | "actual_calendar" | "manual";
export type ActualWorkingDayMode = "actual_shift" | "actual_calendar";
export type MonthlyProrateEarning = "monthly_entitle" | "use_actual" | "use_manual";
export type CarryOverExpireType = "specific_month" | "never";
export type LeaveEligibility = "both" | "male" | "female";

export interface LeaveTypePolicyConfig {
  allow_negative_balance: boolean;
  balance_type: LeaveBalanceType;
  allow_prorate: boolean;
  excluded_entitlement_contract_types: string[];
  is_yearly_entitlement: boolean;
  prorate_template: ProrateTemplate;
  prorate_manual_days: number;
  actual_working_day_mode: ActualWorkingDayMode;
  working_week: number[];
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
}

export interface AttachmentRule {
  from_days: number;
  to_days: number;
}

export interface AdvanceNoticeRule extends AttachmentRule {
  business_days: number;
}

export function findRangeRule<T extends AttachmentRule>(rules: readonly T[] | undefined, days: number): T | null {
  return rules?.find((rule) => days >= rule.from_days && (rule.to_days === 0 || days <= rule.to_days)) ?? null;
}

export function isAttachmentRequired(
  type: Pick<LeaveTypeSetting, "require_attachment" | "rate" | "code" | "name" | "policy_config"> | null | undefined,
  days: number
): boolean {
  if (!type?.require_attachment) return false;
  const rules = resolveLeaveTypePolicyConfig(type).attachment_rules;
  if (!rules.length) return true;
  const rate = Number(type.rate);
  const deducted = Math.round(days * (Number.isFinite(rate) && rate > 0 ? rate : 1) * 100) / 100;
  return findRangeRule(rules, deducted) !== null;
}

export function defaultLeaveTypePolicyConfig(codeOrName = ""): LeaveTypePolicyConfig {
  const normalized = codeOrName.trim().toLowerCase();
  const isAnnual = normalized === "al" || normalized === "annual" || normalized.includes("annual leave");
  return {
    allow_negative_balance: false,
    balance_type: "annual",
    allow_prorate: isAnnual,
    excluded_entitlement_contract_types: [],
    is_yearly_entitlement: true,
    prorate_template: "actual_calendar",
    prorate_manual_days: 26,
    actual_working_day_mode: "actual_calendar",
    working_week: [0, 1, 1, 1, 1, 1, 0],
    monthly_prorate_from_day: 1,
    monthly_prorate_to_day: 31,
    monthly_prorate_earning: "monthly_entitle",
    allow_carry_over: isAnnual,
    max_carry_over_days: isAnnual ? 6 : 0,
    carry_over_min_balance: 0,
    carry_over_expire_type: isAnnual ? "specific_month" : "never",
    carry_over_expire_months: isAnnual ? 3 : 0,
    eligible_entitlement_contract_types: [],
    monthly_entitlement_source: "employee_allowance",
    fixed_monthly_entitlement_days: 1.5,
    partial_month_method: "proportional",
    partial_month_rules: cloneDefaultPartialMonthRules(),
    rounding_precision: 1,
    rounding_method: "nearest",
    require_probation_confirmation: false,
    probation_length_months: 0,
    advance_notice_rules: [],
    attachment_rules: [],
    retroactive_probation_accrual: true,
    probation_early_exit: "forfeit",
    seniority_enabled: isAnnual,
    seniority_every_years: 3,
    seniority_extra_days: 1,
  };
}

export function resolveLeaveTypePolicyConfig(
  item?: Partial<Pick<LeaveTypeSetting, "code" | "name" | "policy_config">> | null
): LeaveTypePolicyConfig {
  const base = defaultLeaveTypePolicyConfig(item?.code || item?.name || "");
  const merged = { ...base, ...item?.policy_config, is_yearly_entitlement: true };
  return merged.prorate_template === "manual"
    ? merged
    : { ...merged, actual_working_day_mode: merged.prorate_template };
}

export function resolveAnnualAllowance(cfg: LeaveTypePolicyConfig, employeeAnnualDays?: number | null): number {
  const own = employeeAnnualDays === null || employeeAnnualDays === undefined ? Number.NaN : Number(employeeAnnualDays);
  if (cfg.monthly_entitlement_source === "employee_allowance" && Number.isFinite(own) && own >= 0) return own;
  return Math.round(cfg.fixed_monthly_entitlement_days * 12 * 100) / 100;
}

export interface ProratePreviewMonth {
  year?: number;
  month: number;
  label: string;
  eligible_days: number;
  days: number;
  partial: boolean;
  explanation: string;
  explanation_key?: string;
  explanation_values?: Record<string, string | number>;
  status: "credited" | "pending";
}

export interface ProratePreviewResult {
  employee: {
    id: string;
    code: string | null;
    name: string;
    branch: string | null;
    contract_type: string | null;
    hiring_status: string | null;
    status: string | null;
    join_date: string | null;
    confirmed_at: string | null;
    confirmed_source?: "hr" | "probation_length" | "joining_date" | null;
    exit_date: string | null;
    annual_leave_days: number;
  };
  policy: {
    leave_type: string;
    version: string;
    saved_on: string | null;
    is_draft: boolean;
    partial_month_method: PartialMonthMethod;
    annual_allowance: number | null;
    monthly_entitlement: number | null;
    entitlement_source: MonthlyEntitlementSource;
    rounding: string;
    rounding_method: RoundingMethod;
    rounding_precision: number;
    require_probation_confirmation: boolean;
    retroactive_probation_accrual: boolean;
    probation_early_exit: ProbationEarlyExitTreatment;
  };
  year: number;
  as_of: string;
  status: "ineligible" | "not_started" | "pending_probation" | "credited" | "forfeited" | "manual_review";
  contract_eligible: boolean;
  months: ProratePreviewMonth[];
  totals: {
    credited: number;
    pending: number;
    seniority: number;
    entitlement: number;
    carried_in: number;
    carried_in_pending?: number;
    used: number;
    available: number;
  };
  carry_forward?: {
    from_year: number;
    carried_in_previous_year: number;
    earned: number;
    seniority: number;
    used: number;
    year_end_balance: number;
    carried: number;
    forfeited: number;
    pending: boolean;
    max_days: number;
    min_balance: number;
    expires_on: string | null;
  } | null;
}

export interface ProratePreviewRequest {
  employee_id: string;
  leave_type_id?: string;
  code: string;
  name?: string;
  policy_config: LeaveTypePolicyConfig;
  as_of?: string;
}

export function previewLeaveProrate(payload: ProratePreviewRequest): Promise<ProratePreviewResult> {
  return api.post<ProratePreviewResult>("/reference/leave-types/prorate-preview", payload);
}

export interface LeaveTypeSetting {
  id: string;
  code: string;
  name: string;
  /** Hex colour for the Leave Records badge and the Attendance Logs highlight. */
  color?: string | null;
  /** Short label shown inside a badge, e.g. "AL". Falls back to `code`. */
  short_code?: string | null;
  period_type: "daily" | "hourly";
  rate: number;
  allow_compensatory: boolean;
  is_unpaid: boolean;
  eligible_for: LeaveEligibility;
  excluded_contract_types: string[];
  request_in_advance: boolean;
  require_attachment: boolean;
  policy_config?: Partial<LeaveTypePolicyConfig>;
  is_active: boolean;
  default_days?: number;
  created_at?: string;
  updated_at?: string;
}

export const DEFAULT_LEAVE_TYPES: LeaveTypeSetting[] = [
  {
    id: "695b219c-0312-4b94-b507-02eece433c49",
    code: "AL",
    name: "Annual Leave",
    period_type: "daily",
    rate: 1.0,
    allow_compensatory: false,
    is_unpaid: false,
    eligible_for: "both",
    excluded_contract_types: ["Internship", "Probation"],
    request_in_advance: false,
    require_attachment: false,
    policy_config: defaultLeaveTypePolicyConfig("AL"),
    is_active: true,
    default_days: 18,
  },
  {
    id: "7d138744-b59d-44c4-963c-0d8dca0a7e00",
    code: "SL",
    name: "Sick Leave",
    period_type: "daily",
    rate: 1.0,
    allow_compensatory: false,
    is_unpaid: false,
    eligible_for: "both",
    excluded_contract_types: [],
    request_in_advance: false,
    require_attachment: true,
    is_active: true,
    default_days: 7,
  },
  {
    id: "2eadbf4a-dd1e-41db-a611-fe7e8587a90d",
    code: "UL",
    name: "Unpaid Leave",
    period_type: "daily",
    rate: 1.0,
    allow_compensatory: false,
    is_unpaid: true,
    eligible_for: "both",
    excluded_contract_types: [],
    request_in_advance: true,
    require_attachment: false,
    is_active: true,
    default_days: 0,
  },
  {
    id: "83b0aee3-9627-42e8-adea-0f1e3522d3e3",
    code: "CL",
    name: "Compensatory Leave",
    period_type: "daily",
    rate: 1.0,
    allow_compensatory: true,
    is_unpaid: false,
    eligible_for: "both",
    excluded_contract_types: [],
    request_in_advance: false,
    require_attachment: false,
    is_active: true,
    default_days: 0,
  },
  {
    id: "178c2925-7940-498c-a5f8-f31a8fc5a186",
    code: "ML",
    name: "Maternity Leave",
    period_type: "daily",
    rate: 1.0,
    allow_compensatory: false,
    is_unpaid: false,
    eligible_for: "female",
    excluded_contract_types: ["Internship"],
    request_in_advance: true,
    require_attachment: true,
    is_active: true,
    default_days: 90,
  },
  {
    id: "81706658-877e-48c4-bb32-88f59b901d44",
    code: "SP",
    name: "Special Leave",
    period_type: "daily",
    rate: 1.0,
    allow_compensatory: false,
    is_unpaid: false,
    eligible_for: "both",
    excluded_contract_types: [],
    request_in_advance: false,
    require_attachment: true,
    is_active: true,
    default_days: 7,
  },
];


const CONTRACT_FAMILY_TOKENS: ReadonlyArray<readonly string[]> = [
  ["probation", "probationary"],
  ["intern", "internship", "trainee"],
  ["udc", "permanent", "unfixed"],
  ["fdc", "fixed duration"],
  ["part-time", "part time", "parttime"],
  ["apprentice"],
];

function matchesContractFamily(excluded: string, candidate: string): boolean {
  const normExcluded = excluded.replace(/[\s-]+/g, " ");
  const normCandidate = candidate.replace(/[\s-]+/g, " ");
  return CONTRACT_FAMILY_TOKENS.some(
    (family) =>
      family.some((token) => normExcluded.includes(token)) &&
      family.some((token) => normCandidate.includes(token))
  );
}

/** Matches configured leave-type contract exclusions against employee contract/employment types. */
export function isContractTypeExcluded(
  excludedContractTypes: readonly string[] | null | undefined,
  employee?: { contract_type?: string | null; employment_type?: string | null; employee_level?: string | null; hiring_status?: string | null; status?: string | null } | null
): boolean {
  if (!excludedContractTypes?.length || !employee) return false;
  const states = [employee.hiring_status, employee.status].map((value) => value?.trim().toLowerCase() ?? "");
  const isOnProbationOrInternship = states.some((state) => state === "probation" || state === "intern" || state === "internship");
  const candidates = [employee.contract_type, employee.employment_type, ...(isOnProbationOrInternship ? [employee.employee_level] : [])]
    .map((value) => value?.trim().toLowerCase() ?? "")
    .filter(Boolean);
  if (!candidates.length) return false;

  return excludedContractTypes.some((rawExcluded) => {
    const excluded = rawExcluded.trim().toLowerCase();
    if (!excluded) return false;
    return candidates.some(
      (candidate) =>
        candidate === excluded ||
        matchesContractFamily(excluded, candidate) ||
        (excluded.length >= 4 && candidate.includes(excluded))
    );
  });
}

/**
 * Normalizes any leave type setting or code/slug string into a consistent form identifier
 */
export function getLeaveTypeSlug(item: { code?: string; name?: string } | string | null | undefined): string {
  if (!item) return "annual";
  if (typeof item === "string") {
    return SLUG_BY_CODE.get(item.trim().toUpperCase()) ?? slugFromText(item);
  }
  const code = (item.code || "").trim().toUpperCase();
  return SLUG_BY_CODE.get(code) ?? (item.code || "annual").toLowerCase();
}

export function followsWorkSchedule(leaveType: string): boolean {
  return getLeaveTypeSlug(leaveType) !== "maternity";
}

const SLUG_BY_CODE = new Map<string, string>([
  ["AL", "annual"],
  ["SL", "sick"],
  ["UL", "unpaid"],
  ["UP", "unpaid"],
  ["CL", "compensatory"],
  ["ML", "maternity"],
  ["SP", "special"],
  ["PL", "paternity"],
  ["BL", "bereavement"],
  ["STL", "study"],
]);

const SLUG_KEYWORDS: ReadonlyArray<readonly [keyword: string, slug: string]> = [
  ["annual", "annual"],
  ["sick", "sick"],
  ["unpaid", "unpaid"],
  ["compensat", "compensatory"],
  ["maternity", "maternity"],
  ["special", "special"],
  ["paternity", "paternity"],
  ["bereavement", "bereavement"],
  ["study", "study"],
];

function slugFromText(text: string): string {
  const lower = text.toLowerCase();
  return SLUG_KEYWORDS.find(([keyword]) => lower.includes(keyword))?.[1] ?? lower;
}

/**
 * Returns UI theme colors and icons for a leave type code or slug
 */
export function getLeaveTypeTheme(codeOrSlug: string): {
  icon: string;
  bg: string;
  text: string;
  border: string;
  badgeBg: string;
} {
  const slug = getLeaveTypeSlug(codeOrSlug);
  switch (slug) {
    case "annual":
      return {
        icon: "ri-sun-line",
        bg: "bg-emerald-50",
        text: "text-emerald-700",
        border: "border-emerald-200",
        badgeBg: "bg-emerald-100 text-emerald-800",
      };
    case "sick":
      return {
        icon: "ri-heart-pulse-line",
        bg: "bg-rose-50",
        text: "text-rose-700",
        border: "border-rose-200",
        badgeBg: "bg-rose-100 text-rose-800",
      };
    case "special":
      return {
        icon: "ri-star-line",
        bg: "bg-amber-50",
        text: "text-amber-700",
        border: "border-amber-200",
        badgeBg: "bg-amber-100 text-amber-800",
      };
    case "maternity":
      return {
        icon: "ri-parent-line",
        bg: "bg-pink-50",
        text: "text-pink-700",
        border: "border-pink-200",
        badgeBg: "bg-pink-100 text-pink-800",
      };
    case "compensatory":
      return {
        icon: "ri-calendar-check-line",
        bg: "bg-teal-50",
        text: "text-teal-700",
        border: "border-teal-200",
        badgeBg: "bg-teal-100 text-teal-800",
      };
    case "unpaid":
      return {
        icon: "ri-pause-circle-line",
        bg: "bg-muted",
        text: "text-foreground",
        border: "border-border",
        badgeBg: "bg-muted text-foreground",
      };
    case "paternity":
      return {
        icon: "ri-user-heart-line",
        bg: "bg-indigo-50",
        text: "text-indigo-700",
        border: "border-indigo-200",
        badgeBg: "bg-indigo-100 text-indigo-800",
      };
    case "bereavement":
      return {
        icon: "ri-empathize-line",
        bg: "bg-purple-50",
        text: "text-purple-700",
        border: "border-purple-200",
        badgeBg: "bg-purple-100 text-purple-800",
      };
    case "study":
      return {
        icon: "ri-book-open-line",
        bg: "bg-blue-50",
        text: "text-blue-700",
        border: "border-blue-200",
        badgeBg: "bg-blue-100 text-blue-800",
      };
    default:
      return {
        icon: "ri-calendar-event-line",
        bg: "bg-muted",
        text: "text-foreground",
        border: "border-border",
        badgeBg: "bg-muted text-foreground",
      };
  }
}

export function getStoredLeaveTypes(): LeaveTypeSetting[] {
  return cachedLeaveSettings?.data || DEFAULT_LEAVE_TYPES;
}

const DEFAULT_ELIGIBILITY: Record<string, LeaveEligibility> = { maternity: "female", paternity: "male" };

export function isLeaveTypeOpenToGender(
  leaveType: string,
  gender: string | null | undefined,
  types: LeaveTypeSetting[] = getStoredLeaveTypes()
): boolean {
  const slug = getLeaveTypeSlug(leaveType);
  const eligibleFor = types.find((type) => getLeaveTypeSlug(type) === slug)?.eligible_for ?? DEFAULT_ELIGIBILITY[slug] ?? "both";
  const normalized = gender?.trim().toLowerCase();
  if (eligibleFor === "both" || (normalized !== "male" && normalized !== "female")) return true;
  return normalized === eligibleFor;
}

let cachedLeaveSettings: { data: LeaveTypeSetting[]; timestamp: number } | null = null;
let inflightLeaveSettings: Promise<LeaveTypeSetting[]> | null = null;


export async function fetchLeaveSettings(force = false): Promise<LeaveTypeSetting[]> {
  if (!force && cachedLeaveSettings && Date.now() - cachedLeaveSettings.timestamp < 120000) {
    return cachedLeaveSettings.data;
  }

  if (!inflightLeaveSettings) {
    inflightLeaveSettings = loadLeaveSettings().finally(() => {
      inflightLeaveSettings = null;
    });
  }
  return inflightLeaveSettings;
}

async function loadLeaveSettings(): Promise<LeaveTypeSetting[]> {
  try {
    const data = await api.get<LeaveTypeSetting[]>("/reference/leave-types/settings");
    cachedLeaveSettings = { data, timestamp: Date.now() };
    return data;
  } catch (err) {
    console.error("Failed to fetch leave types from API:", err);
    return [];
  }
}

export async function upsertLeaveSetting(
  item: Omit<LeaveTypeSetting, "id"> & { id?: string }
): Promise<LeaveTypeSetting> {
  const payload = {
    ...item,
    id: item.id || crypto.randomUUID(),
    updated_at: new Date().toISOString(),
  };

  const data = await api.put<LeaveTypeSetting>("/reference/leave-types", payload);
  const saved = (data || payload) as LeaveTypeSetting;
  const current = cachedLeaveSettings?.data || [];
  cachedLeaveSettings = {
    data: [...current.filter((x) => x.id !== saved.id), saved],
    timestamp: Date.now(),
  };
  window.dispatchEvent(new CustomEvent("leave_types_settings_updated", { detail: cachedLeaveSettings.data }));
  return saved;
}

export async function deleteLeaveSetting(id: string): Promise<boolean> {
  await api.delete(`/reference/leave-types/${id}`);
  if (cachedLeaveSettings) {
    cachedLeaveSettings = {
      data: cachedLeaveSettings.data.filter((x) => x.id !== id),
      timestamp: Date.now(),
    };
    window.dispatchEvent(new CustomEvent("leave_types_settings_updated", { detail: cachedLeaveSettings.data }));
  }
  return true;
}
