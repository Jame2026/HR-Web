import { api } from "@/shared/lib/apiClient";

export type LeaveBalanceType = "annual" | "monthly";
export type ProrateTemplate = "actual_shift" | "actual_calendar" | "manual";
export type MonthlyProrateEarning = "monthly_entitle" | "use_actual" | "use_manual";
export type CarryOverExpireType = "specific_month" | "never";

export interface LeaveTypePolicyConfig {
  allow_negative_balance: boolean;
  balance_type: LeaveBalanceType;
  allow_prorate: boolean;
  excluded_entitlement_contract_types: string[];
  is_yearly_entitlement: boolean;
  prorate_template: ProrateTemplate;
  monthly_prorate_from_day: number;
  monthly_prorate_to_day: number;
  monthly_prorate_earning: MonthlyProrateEarning;
  allow_carry_over: boolean;
  max_carry_over_days: number;
  carry_over_min_balance: number;
  carry_over_expire_type: CarryOverExpireType;
  carry_over_expire_months: number;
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
    monthly_prorate_from_day: 1,
    monthly_prorate_to_day: 31,
    monthly_prorate_earning: "monthly_entitle",
    allow_carry_over: isAnnual,
    max_carry_over_days: isAnnual ? 6 : 0,
    carry_over_min_balance: 0,
    carry_over_expire_type: isAnnual ? "specific_month" : "never",
    carry_over_expire_months: isAnnual ? 3 : 0,
  };
}

export function resolveLeaveTypePolicyConfig(
  item?: Partial<Pick<LeaveTypeSetting, "code" | "name" | "policy_config">> | null
): LeaveTypePolicyConfig {
  const base = defaultLeaveTypePolicyConfig(item?.code || item?.name || "");
  return { ...base, ...item?.policy_config };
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
  eligible_for: "both" | "male" | "female";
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


/**
 * Normalizes any leave type setting or code/slug string into a consistent form identifier
 */
export function getLeaveTypeSlug(item: { code?: string; name?: string } | string | null | undefined): string {
  if (!item) return "annual";
  const code = (typeof item === "string" ? item : item?.code || "").trim().toUpperCase();

  switch (code) {
    case "AL":
      return "annual";
    case "SL":
      return "sick";
    case "UL":
    case "UP":
      return "unpaid";
    case "CL":
      return "compensatory";
    case "ML":
      return "maternity";
    case "SP":
      return "special";
    case "PL":
      return "paternity";
    case "BL":
      return "bereavement";
    case "STL":
      return "study";
    default: {
      if (typeof item === "string") {
        const lower = item.toLowerCase();
        if (lower.includes("annual")) return "annual";
        if (lower.includes("sick")) return "sick";
        if (lower.includes("unpaid")) return "unpaid";
        if (lower.includes("compensat")) return "compensatory";
        if (lower.includes("maternity")) return "maternity";
        if (lower.includes("special")) return "special";
        if (lower.includes("paternity")) return "paternity";
        if (lower.includes("bereavement")) return "bereavement";
        if (lower.includes("study")) return "study";
        return lower;
      }
      return (item.code || "annual").toLowerCase();
    }
  }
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

let cachedLeaveSettings: { data: LeaveTypeSetting[]; timestamp: number } | null = null;
let inflightLeaveSettings: Promise<LeaveTypeSetting[]> | null = null;


export async function fetchLeaveSettings(force = false): Promise<LeaveTypeSetting[]> {
  if (!force && cachedLeaveSettings && Date.now() - cachedLeaveSettings.timestamp < 120000) {
    return cachedLeaveSettings.data;
  }

  if (inflightLeaveSettings) return inflightLeaveSettings;

  inflightLeaveSettings = (async () => {
    try {
      const data = await api.get<LeaveTypeSetting[]>("/reference/leave-types/settings");

      cachedLeaveSettings = { data: data as LeaveTypeSetting[], timestamp: Date.now() };
      return data as LeaveTypeSetting[];
    } catch (err) {
      console.error("Failed to fetch leave types from API:", err);
    }
    return [];
  })().finally(() => {
    inflightLeaveSettings = null;
  });

  return inflightLeaveSettings;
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
