import type { CrossBuScopeFilter } from "../../types";

export interface AuditFiltersProps {
  search: string;
  setSearch: (search: string) => void;
  moduleFilter: string;
  setModuleFilter: (module: string) => void;
  actionFilter: string;
  setActionFilter: (action: string) => void;
  buFilter: string;
  setBuFilter: (bu: string) => void;
  availableBusinessUnits: string[];
  scopeFilter: CrossBuScopeFilter;
  setScopeFilter: (scope: CrossBuScopeFilter) => void;
  dateFrom: string;
  setDateFrom: (date: string) => void;
  dateTo: string;
  setDateTo: (date: string) => void;
  onClearAll: () => void;
}

export type ActiveDropdownType = "bu" | "scope" | "module" | "action" | null;

export const SCOPE_CONFIG: {
  value: CrossBuScopeFilter;
  label: string;
  icon: string;
}[] = [
  { value: "all", label: "All Scopes", icon: "ri-organization-chart" },
  { value: "local", label: "Local BU Actions", icon: "ri-building-line" },
  { value: "cross_bu", label: "Across-Site BU Actions", icon: "ri-arrow-left-right-line" },
];

export const MODULE_ICONS: Record<string, string> = {
  all: "ri-apps-2-line",
  hire: "ri-user-add-line",
  leave: "ri-calendar-event-line",
  payroll: "ri-money-dollar-circle-line",
  onboarding: "ri-user-shared-line",
  employees: "ri-team-line",
  offboard: "ri-user-unfollow-line",
  it: "ri-computer-line",
  finance: "ri-bank-card-line",
  benefits: "ri-gift-line",
  tools: "ri-tools-line",
  unity: "ri-apps-line",
  branches: "ri-store-2-line",
  settings: "ri-settings-3-line",
};
