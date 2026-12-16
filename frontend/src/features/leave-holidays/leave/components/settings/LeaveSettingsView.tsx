import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useMemo } from "react";
import { type LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveEntitlementRulesTabContent } from "./LeaveEntitlementRulesTabContent";
import { LeaveApprovalFlowTabContent } from "./approval-flow/LeaveApprovalFlowTabContent";
import { LeaveHrReviewerSetting } from "./LeaveHrReviewerSetting";
import { LeaveTypeRuleModal } from "./LeaveTypeRuleModal";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";

interface LeaveSettingsViewProps {
  leaveTypes: LeaveTypeSetting[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  canModify?: boolean;
  employees?: Array<{ id: string; nationality?: string | null; first_name?: string; last_name?: string; role?: string; department?: string; full_name?: string; contract_type?: string | null; employee_code?: string | null }>;
  availableLeaveCodes?: string[];
  onCreateNew: () => void;
  onEdit: (type: LeaveTypeSetting) => void;
  onDelete: (id: string, name: string) => void;
  onToggleActive: (type: LeaveTypeSetting) => void;
  onBack: () => void;
}

type LeaveSystemTab =
  | "leave_type"
  | "entitlement_rule"
  | "blackout_date"
  | "compensatory_rule"
  | "leave_hourly"
  | "approval_flow"
  | "settings";

const VALID_SETTINGS_TABS = new Set<LeaveSystemTab>([
  "leave_type",
  "entitlement_rule",
  "blackout_date",
  "compensatory_rule",
  "leave_hourly",
  "approval_flow",
  "settings",
]);

const LEAVE_SETTINGS_TABS: { id: LeaveSystemTab; label: string }[] = [
  { id: "leave_type", label: "Leave Type" },
  { id: "entitlement_rule", label: "Leave Entitlement Rule" },
  { id: "blackout_date", label: "Blackout Date Rule" },
  { id: "compensatory_rule", label: "Compensatory Rule" },
  { id: "leave_hourly", label: "Leave Hourly Rule" },
  { id: "approval_flow", label: "Approval Flow" },
  { id: "settings", label: "Settings" },
];

function matchesLeaveTypeSearch(item: LeaveTypeSetting, query: string): boolean {
  const q = query.toLowerCase();
  return item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q);
}

function matchesLeaveTypeStatus(
  item: LeaveTypeSetting,
  statusFilter: "all" | "active" | "disabled",
): boolean {
  if (statusFilter === "all") return true;
  if (statusFilter === "active") return item.is_active;
  return !item.is_active;
}

function getInitialSettingsTab(): LeaveSystemTab {
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab")?.replaceAll("-", "_") as LeaveSystemTab;
    if (tabParam && VALID_SETTINGS_TABS.has(tabParam)) {
      return tabParam;
    }
    const hash = window.location.hash?.replace(/^#/, "").replaceAll("-", "_") as LeaveSystemTab;
    if (hash && VALID_SETTINGS_TABS.has(hash)) {
      return hash;
    }
  } catch {
    // fallback
  }
  return "leave_type";
}

export const LeaveSettingsView: React.FC<LeaveSettingsViewProps> = ({
  leaveTypes,
  loading,
  searchQuery,
  setSearchQuery,
  canModify = false,
  employees = [],
  availableLeaveCodes,
  onCreateNew,
  onEdit,
  onDelete,
  onToggleActive,
  onBack,
}) => {
  const $ui = useAppUiText();
  const [activeTab, setActiveTab] = useState<LeaveSystemTab>(getInitialSettingsTab);

  const handleSelectTab = (tab: LeaveSystemTab) => {
    setActiveTab(tab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore
    }
  };

  React.useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.get("tab")) {
        url.searchParams.set("tab", activeTab);
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // ignore
    }
  }, [activeTab]);
  React.useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getInitialSettingsTab());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("all");
  const [periodFilter, setPeriodFilter] = useState<"all" | "daily" | "hourly">("all");
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [viewRuleType, setViewRuleType] = useState<LeaveTypeSetting | null>(null);

  // Close menus on outside click or scroll
  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest("#period-dropdown-menu") &&
        !target.closest(".period-dropdown-btn")
      ) {
        setShowPeriodDropdown(false);
      }
      if (
        !target.closest("#status-dropdown-menu") &&
        !target.closest(".status-dropdown-btn")
      ) {
        setShowStatusDropdown(false);
      }
    };

    const handleWindowScroll = () => {
      setShowPeriodDropdown(false);
      setShowStatusDropdown(false);
    };

    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("scroll", handleWindowScroll, true);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("scroll", handleWindowScroll, true);
    };
  }, []);

  const filteredTypes = useMemo(() => {
    return leaveTypes.filter(
      (t) =>
        matchesLeaveTypeSearch(t, searchQuery) &&
        matchesLeaveTypeStatus(t, statusFilter) &&
        (periodFilter === "all" || t.period_type === periodFilter),
    );
  }, [leaveTypes, searchQuery, statusFilter, periodFilter]);

  return (
    <div className="w-full space-y-5 font-sans pb-12">
      {/* Page Title & Back Button */}
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-normal text-foreground tracking-tight">{$ui("Leave Setting")}</h1>

        <Button
          type="button"
          variant="outline"
          onClick={onBack}
        >
          <AppIcon className="ri-arrow-left-line size-4" />
          <span>{$ui("Back")}</span>
        </Button>
      </div>

      {/* System Tabs */}
      <div className="w-full border-b border-border flex items-center gap-6 sm:gap-8 overflow-x-auto text-sm sm:text-base font-normal">
        {LEAVE_SETTINGS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleSelectTab(tab.id)}
            className={`pb-2.5 pt-0.5 whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded-sm ${
              activeTab === tab.id
                ? "text-foreground font-bold"
                : "text-muted-foreground hover:text-foreground font-medium"
            }`}
          >
            {$ui(tab.label)}
          </button>
        ))}
      </div>

      {/* TAB 1: LEAVE TYPE (Mockup Main View) */}
      {activeTab === "leave_type" && (
        <div className="space-y-4">
          {/* Controls Bar: Search on Left, Filter & Status on Right */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
              <input
                type="text"
                placeholder={$ui("Search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-input rounded-lg text-xs focus:outline-none focus:border-primary shadow-2xs"
              />
            </div>

            {/* Filter & Status Popovers */}
            <div className="flex items-center gap-2.5 flex-wrap">
              {/* Period Type Filter Popover */}
              <div className="relative">
                <Button
                  type="button"
                  variant={periodFilter !== "all" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setShowPeriodDropdown(!showPeriodDropdown);
                    setShowStatusDropdown(false);
                  }}
                  className="period-dropdown-btn text-xs font-semibold gap-1.5"
                >
                  <AppIcon className="ri-equalizer-line size-3.5" />
                  <span>{$ui("Filter")}{periodFilter !== "all" ? $ui(": {{value0}}", { value0: (periodFilter) }) : ""}
                  </span>
                  <AppIcon
                    className={`ri-arrow-down-s-line size-3.5 transition-transform duration-150 ${
                      showPeriodDropdown ? "rotate-180" : ""
                    }`}
                  />
                </Button>

                {showPeriodDropdown && (
                  <div
                    id="period-dropdown-menu"
                    className="absolute right-0 mt-2 w-52 bg-white border border-border rounded-xl shadow-lg py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100"
                  >
                    <div className="px-3 py-1.5 border-b border-border text-[11px] text-muted-foreground font-bold uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <AppIcon className="ri-equalizer-line size-3.5 text-primary dark:text-blue-400" />
                        <span>{$ui("Period Type")}</span>
                      </span>
                      {periodFilter !== "all" && (
                        <button
                          type="button"
                          onClick={() => {
                            setPeriodFilter("all");
                            setShowPeriodDropdown(false);
                          }}
                          className="text-xs text-primary hover:underline cursor-pointer font-bold lowercase"
                        >{$ui("Reset")}</button>
                      )}
                    </div>

                    <div className="p-1 space-y-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setPeriodFilter("all");
                          setShowPeriodDropdown(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          periodFilter === "all"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("All Period Types")}</span>
                        {periodFilter === "all" && (
                          <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPeriodFilter("daily");
                          setShowPeriodDropdown(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          periodFilter === "daily"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("Daily")}</span>
                        {periodFilter === "daily" && (
                          <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPeriodFilter("hourly");
                          setShowPeriodDropdown(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          periodFilter === "hourly"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("Hourly")}</span>
                        {periodFilter === "hourly" && (
                          <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Status Filter Popover */}
              <div className="relative">
                <Button
                  type="button"
                  variant={statusFilter !== "all" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setShowStatusDropdown(!showStatusDropdown);
                    setShowPeriodDropdown(false);
                  }}
                  className="status-dropdown-btn text-xs font-semibold gap-1.5"
                >
                  <AppIcon className="ri-shield-check-line size-3.5" />
                  <span>{$ui("Status")}{statusFilter !== "all" ? $ui(": {{value0}}", { value0: (statusFilter) }) : ""}
                  </span>
                  <AppIcon
                    className={`ri-arrow-down-s-line size-3.5 transition-transform duration-150 ${
                      showStatusDropdown ? "rotate-180" : ""
                    }`}
                  />
                </Button>

                {showStatusDropdown && (
                  <div
                    id="status-dropdown-menu"
                    className="absolute right-0 mt-2 w-52 bg-white border border-border rounded-xl shadow-lg py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100"
                  >
                    <div className="px-3 py-1.5 border-b border-border text-[11px] text-muted-foreground font-bold uppercase tracking-wider flex items-center justify-between">
                      <span>{$ui("Status")}</span>
                      {statusFilter !== "all" && (
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter("all");
                            setShowStatusDropdown(false);
                          }}
                          className="text-xs text-primary hover:underline cursor-pointer font-bold lowercase"
                        >{$ui("Reset")}</button>
                      )}
                    </div>

                    <div className="p-1 space-y-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("all");
                          setShowStatusDropdown(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          statusFilter === "all"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("All Status")}</span>
                        {statusFilter === "all" && (
                          <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("active");
                          setShowStatusDropdown(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          statusFilter === "active"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          <span>{$ui("Active")}</span>
                        </div>
                        {statusFilter === "active" && (
                          <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("disabled");
                          setShowStatusDropdown(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          statusFilter === "disabled"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-slate-400" />
                          <span>{$ui("Disabled")}</span>
                        </div>
                        {statusFilter === "disabled" && (
                          <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {canModify && (
                <Button
                  type="button"
                  onClick={onCreateNew}
                  size="sm"
                  className="ml-auto sm:ml-0 text-xs font-semibold gap-1.5"
                >
                  <AppIcon className="ri-add-line size-4" />
                  <span>{$ui("Create Leave Type")}</span>
                </Button>
              )}
            </div>
          </div>

          {/* Table Matching Mockup */}
          <div className="bg-white rounded-xl border border-border shadow-xs overflow-visible">
            {(() => {
              if (loading) {
                return (
                  <div className="p-8 text-center text-muted-foreground text-xs">
                    <i className="ri-loader-4-line animate-spin text-base inline-block mr-1" />{$ui("Loading leave types...")}</div>
                );
              }
              if (filteredTypes.length === 0) {
                return (
                  <div className="p-8 text-center text-muted-foreground text-xs">{$ui("No leave types found.")}</div>
                );
              }
              return (
                <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead className="bg-muted/60 border-b border-border text-foreground font-bold text-xs sm:text-[13px]">
                    <tr>
                      <th className="py-3 px-3.5 text-center w-12">{$ui("No.")}</th>
                      <th className="py-3 px-3.5">{$ui("Period Type")}</th>
                      <th className="py-3 px-3.5">{$ui("Leave Type Code")}</th>
                      <th className="py-3 px-3.5">{$ui("Leave Type Name")}</th>
                      <th className="py-3 px-3.5 text-center">{$ui("Total")}</th>
                      <th className="py-3 px-3.5 text-center">{$ui("Status")}</th>
                      <th className="py-3 px-3.5 text-center w-20">
                        <span className="inline-flex items-center justify-center" title={$ui("Settings")}>
                          <i className="ri-equalizer-line text-sm text-muted-foreground" />
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs sm:text-sm">
                    {filteredTypes.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-accent transition-colors"
                      >
                        {/* No. */}
                        <td className="py-3 px-3.5 text-center text-muted-foreground font-semibold">
                          {idx + 1}
                        </td>

                        {/* Period Type */}
                        <td className="py-3 px-3.5 capitalize font-medium text-foreground">
                          {item.period_type}
                        </td>

                        {/* Leave Type Code */}
                        <td className="py-3 px-3.5 font-bold text-foreground">
                          <span className="px-2 py-0.5 rounded bg-muted font-mono text-xs">
                            {item.code}
                          </span>
                        </td>

                        {/* Leave Type Name with Khmer text */}
                        <td className="py-3 px-3.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-foreground text-xs sm:text-sm">
                              {item.name}
                            </span>
                            {item.require_attachment && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block shrink-0"
                                title={$ui("Requires attachment / medical cert")}
                              />
                            )}
                          </div>
                        </td>

                        {/* Total */}
                        <td className="py-2.5 px-3.5 text-center font-bold text-foreground">
                          1
                        </td>

                        {/* Status */}
                        <td className="py-2.5 px-3.5 text-center">
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <span
                              aria-hidden="true"
                              className={`size-2 rounded-full ${
                                item.is_active ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            <span
                              className={`text-xs font-medium ${
                                item.is_active
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {item.is_active ? $ui("Active") : $ui("Disabled")}
                            </span>
                          </span>
                        </td>

                        {/* Settings Action Button */}
                        <td className="px-2 py-1 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                title={$ui("Actions")}
                                aria-label={$ui("Actions")}
                                className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent"
                              >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                  <circle cx="12" cy="5" r="2" />
                                  <circle cx="12" cy="12" r="2" />
                                  <circle cx="12" cy="19" r="2" />
                                </svg>
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="z-[60] min-w-56 rounded-lg bg-card shadow-lg">
                              <DropdownMenuItem
                                onSelect={() => setViewRuleType(item)}
                                className="cursor-pointer gap-2.5 text-sm"
                              >
                                <i className="ri-eye-line text-base" aria-hidden="true" />
                                {$ui("view this leave entitlement rule")}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => onEdit(item)}
                                className="cursor-pointer gap-2.5 text-sm"
                              >
                                <i className="ri-edit-line text-base" aria-hidden="true" />
                                {$ui("edit this leave entitlement rule")}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => onToggleActive(item)}
                                className="cursor-pointer gap-2.5 text-sm"
                              >
                                <i
                                  className={`${
                                    item.is_active ? "ri-toggle-line" : "ri-toggle-fill"
                                  } text-base`}
                                  aria-hidden="true"
                                />
                                {item.is_active ? $ui("inactive") : $ui("active")}
                                {$ui("this leave entitlement rule")}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => onDelete(item.id, item.name)}
                                className="cursor-pointer gap-2.5 text-sm text-rose-600 dark:text-rose-400"
                              >
                                <i className="ri-delete-bin-line text-base" aria-hidden="true" />
                                {$ui("delete this leave entitlement rule")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              );
            })()}
          </div>


      </div>
    )}

      {/* TAB 2: LEAVE ENTITLEMENT RULE */}
      {activeTab === "entitlement_rule" && (
        <div className="space-y-6">
          <LeaveEntitlementRulesTabContent
            canModify={canModify}
            employees={employees}
            availableLeaveCodes={availableLeaveCodes}
          />
        </div>
      )}

      {/* TAB 3: BLACKOUT DATE RULE */}
      {activeTab === "blackout_date" && (
        <div className="space-y-6 font-sans">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("BLACKOUT DATE RULE INFO")}</h2>

            {canModify && (
              <button
                type="button"
                onClick={() => alert(appUiText("Add Blackout Date Rule feature"))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-primary text-primary hover:bg-sky-50 dark:hover:bg-sky-950/30 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
              >
                <i className="ri-add-circle-line text-sm" />
                <span>{$ui("Add Blackout Date Rule")}</span>
              </button>
            )}
          </div>

          <div className="bg-white border border-border rounded shadow-2xs overflow-hidden">
            <div className="px-4 py-2.5 bg-white border-b border-border flex items-center justify-between">
              <span className="font-bold text-foreground text-xs">{$ui("Company Operational Blackout Periods")}</span>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-white border-b border-border text-foreground font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 w-12 font-semibold">{$ui("No.")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Rule Name")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Date Range")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Restricted Leave Types")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Applies To")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Exception Authority")}</th>
                    <th className="py-2.5 px-3 text-center font-semibold w-24">{$ui("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-foreground">
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground text-xs">{$ui("No records found")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: COMPENSATORY RULE */}
      {activeTab === "compensatory_rule" && (
        <div className="space-y-6 font-sans">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("COMPENSATORY RULE INFO")}</h2>

            {canModify && (
              <button
                type="button"
                onClick={() => alert(appUiText("Add Compensatory Rule feature"))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-primary text-primary hover:bg-sky-50 dark:hover:bg-sky-950/30 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
              >
                <i className="ri-add-circle-line text-sm" />
                <span>{$ui("Add Compensatory Rule")}</span>
              </button>
            )}
          </div>

          <div className="bg-white border border-border rounded shadow-2xs overflow-hidden">
            <div className="px-4 py-2.5 bg-white border-b border-border flex items-center justify-between">
              <span className="font-bold text-foreground text-xs">{$ui("Compensatory Time-Off (Comp Leave) Conversion Rules")}</span>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-white border-b border-border text-foreground font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 w-12 font-semibold">{$ui("No.")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Rule Name")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Source Event")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Credit Ratio")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Validity Period")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Max Cap")}</th>
                    <th className="py-2.5 px-3 text-center font-semibold w-24">{$ui("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-foreground">
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground text-xs">{$ui("No records found")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LEAVE HOURLY RULE */}
      {activeTab === "leave_hourly" && (
        <div className="space-y-6 font-sans">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("LEAVE HOURLY RULE INFO")}</h2>

            {canModify && (
              <button
                type="button"
                onClick={() => alert(appUiText("Add Leave Hourly Rule feature"))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-primary text-primary hover:bg-sky-50 dark:hover:bg-sky-950/30 text-xs font-medium transition-colors cursor-pointer shadow-2xs"
              >
                <i className="ri-add-circle-line text-sm" />
                <span>{$ui("Add Leave Hourly Rule")}</span>
              </button>
            )}
          </div>

          <div className="bg-white border border-border rounded shadow-2xs overflow-hidden">
            <div className="px-4 py-2.5 bg-white border-b border-border flex items-center justify-between">
              <span className="font-bold text-foreground text-xs">{$ui("Short-Term Hourly Leave Configurations")}</span>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-white border-b border-border text-foreground font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 w-12 font-semibold">{$ui("No.")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Rule Name")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Min Slot")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Max Daily Limit")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Deduction Method")}</th>
                    <th className="py-2.5 px-3 font-semibold">{$ui("Advance Request")}</th>
                    <th className="py-2.5 px-3 text-center font-semibold w-24">{$ui("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-foreground">
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted-foreground text-xs">{$ui("No records found")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: APPROVAL FLOW (Exact Match to Screenshot 1, 2, 3) */}
      {activeTab === "approval_flow" && (
        <LeaveApprovalFlowTabContent
          canModify={canModify}
          employees={employees}
        />
      )}

      {/* TAB 4: SETTINGS */}
      {activeTab === "settings" && (
        <div className="space-y-4">
          <div className="p-4 bg-white rounded-2xl border border-border shadow-2xs space-y-4">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <i className="ri-settings-4-line text-primary text-lg" />
              <span>{$ui("General System Configurations")}</span>
            </h2>

            <div className="divide-y divide-border text-xs">
              <LeaveHrReviewerSetting canModify={canModify} employees={employees} />
            </div>
          </div>
        </div>
      )}

      {/* View Rule Modal */}
      {viewRuleType && (
        <LeaveTypeRuleModal type={viewRuleType} onClose={() => setViewRuleType(null)} />
      )}
    </div>
  );
};
