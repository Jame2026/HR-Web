import { api } from "@/shared/lib/apiClient";

export interface LeaveEntitlementBand {
  from_month: number;
  to_month: number;
  annual_days: number;
  monthly_days: number;
  max_request_monthly: number;
}

export interface LeaveEntitlementSetting {
  leave_type_code: string;
  bands: LeaveEntitlementBand[];
}

export type LeaveEntitlementTargetType = "nationality" | "contract" | "department" | "all";

export interface LeaveEntitlementRule {
  id: string;
  code: string;
  name: string;
  leave_type_codes: string[];
  total_employee?: number;
  remark: string;
  status: "Active" | "Disabled";
  target_criteria?: {
    type: LeaveEntitlementTargetType;
    values: string[];
  };
  entitlements?: LeaveEntitlementSetting[];
  created_at?: string;
  updated_at?: string;
}

export const DEFAULT_ENTITLEMENT_RULES: Omit<LeaveEntitlementRule, "created_at" | "updated_at">[] = [
  {
    id: "rule-expat",
    code: "Expat",
    name: "Expatriate Entitlement Rule",
    leave_type_codes: ["AL", "SL", "SP", "ML", "CL"],
    total_employee: 3,
    remark: "For expatriates only",
    status: "Active",
    target_criteria: {
      type: "nationality",
      values: ["Expat", "Foreigner", "Non-Cambodian"],
    },
  },
  {
    id: "rule-local",
    code: "Local",
    name: "Local Employee Entitlement Rule",
    leave_type_codes: ["AL", "SL", "SP", "ML", "CL"],
    total_employee: 130,
    remark: "Applicable for all Cambodian employees",
    status: "Active",
    target_criteria: {
      type: "nationality",
      values: ["Khmer", "Cambodian", "Local"],
    },
  },
];

/** Fetches entitlement rules; if none exist, seeds the defaults (succeeds only for global administrators). */
export async function fetchLeaveEntitlementRules(): Promise<LeaveEntitlementRule[]> {
  let rules: LeaveEntitlementRule[];
  try {
    rules = await api.get<LeaveEntitlementRule[]>("/reference/leave-entitlement-rules");
  } catch (error) {
    console.error("Error fetching leave entitlement rules from DB:", error);
    return [];
  }
  if (rules.length > 0) return rules;

  try {
    const seeded: LeaveEntitlementRule[] = [];
    for (const rule of DEFAULT_ENTITLEMENT_RULES) {
      seeded.push(await api.put<LeaveEntitlementRule>("/reference/leave-entitlement-rules", { ...rule, target_criteria: rule.target_criteria || {} }));
    }
    return seeded;
  } catch {
    return [];
  }
}

/** Saves or updates a rule (global administrators only). */
export async function upsertLeaveEntitlementRule(
  item: Omit<LeaveEntitlementRule, "id"> & { id?: string }
): Promise<LeaveEntitlementRule | null> {
  return api.put<LeaveEntitlementRule>("/reference/leave-entitlement-rules", {
    id: item.id || `rule-${Date.now()}`,
    code: item.code.trim(),
    name: item.name?.trim() || item.code.trim(),
    leave_type_codes: item.leave_type_codes || [],
    total_employee: item.total_employee ?? 0,
    remark: item.remark || "",
    status: item.status || "Active",
    target_criteria: item.target_criteria || {},
    entitlements: item.entitlements || [],
  });
}

export async function deleteLeaveEntitlementRule(id: string): Promise<boolean> {
  await api.delete(`/reference/leave-entitlement-rules/${encodeURIComponent(id)}`);
  return true;
}

export async function toggleLeaveEntitlementRuleStatus(id: string): Promise<LeaveEntitlementRule | null> {
  return api.post<LeaveEntitlementRule>(`/reference/leave-entitlement-rules/${encodeURIComponent(id)}/toggle`);
}
