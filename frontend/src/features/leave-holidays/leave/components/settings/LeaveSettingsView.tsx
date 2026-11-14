import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useMemo } from "react";
import type { LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveEntitlementRulesTabContent } from "./LeaveEntitlementRulesTabContent";
import { LeaveApprovalFlowTabContent } from "./approval-flow/LeaveApprovalFlowTabContent";
import { LeaveHrReviewerSetting } from "./LeaveHrReviewerSetting";

interface LeaveSettingsViewProps {
  leaveTypes: LeaveTypeSetting[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  canModify?: boolean;
  employees?: Array<{ id: string; nationality?: string | null; first_name?: string; last_name?: string; role?: string; department?: string; full_name?: string }>;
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

const VALID_SETTINGS_TABS: LeaveSystemTab[] = [
  "leave_type",
  "entitlement_rule",
  "blackout_date",
  "compensatory_rule",
  "leave_hourly",
  "approval_flow",
  "settings",
];

function getInitialSettingsTab(): LeaveSystemTab {
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab")?.replace(/-/g, "_") as LeaveSystemTab;
    if (tabParam && VALID_SETTINGS_TABS.includes(tabParam)) {
      return tabParam;
    }
    const hash = window.location.hash?.replace(/^#/, "").replace(/-/g, "_") as LeaveSystemTab;
    if (hash && VALID_SETTINGS_TABS.includes(hash)) {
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
  const [activeTab, setActiveTabState] = useState<LeaveSystemTab>(getInitialSettingsTab);

  const handleSelectTab = (tab: LeaveSystemTab) => {
    setActiveTabState(tab);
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
      setActiveTabState(getInitialSettingsTab());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("all");
  const [periodFilter, setPeriodFilter] = useState<"all" | "daily" | "hourly">("all");
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [activeActionItem, setActiveActionItem] = useState<LeaveTypeSetting | null>(null);
  const [menuCoords, setMenuCoords] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);
  const [viewRuleType, setViewRuleType] = useState<LeaveTypeSetting | null>(null);

  // Close menus on outside click or scroll
  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest("#leave-type-action-menu") &&
        !target.closest(".leave-type-settings-btn")
      ) {
        setActiveActionItem(null);
        setMenuCoords(null);
      }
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
      setActiveActionItem(null);
      setMenuCoords(null);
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

  // Open Settings action dropdown with viewport safety & upward flipping
  const handleOpenSettingsMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    item: LeaveTypeSetting
  ) => {
    e.stopPropagation();
    if (activeActionItem?.id === item.id) {
      setActiveActionItem(null);
      setMenuCoords(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const menuHeight = 240;
    const openUpward = spaceBelow < menuHeight;
    const menuWidth = 280;
    const left = Math.max(
      12,
      Math.min(window.innerWidth - menuWidth - 16, rect.right - menuWidth)
    );

    setActiveActionItem(item);
    setMenuCoords({
      top: openUpward ? rect.top - 8 : rect.bottom + 8,
      left,
      openUpward,
    });
  };

  // Filter list
  const filteredTypes = useMemo(() => {
    return leaveTypes.filter((t) => {
      const matchSearch =
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.code.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus =
        statusFilter === "all"
          ? true
          : statusFilter === "active"
          ? t.is_active
          : !t.is_active;
      const matchPeriod =
        periodFilter === "all" ? true : t.period_type === periodFilter;
      return matchSearch && matchStatus && matchPeriod;
    });
  }, [leaveTypes, searchQuery, statusFilter, periodFilter]);

  return (
    <div className="w-full space-y-5 font-sans pb-12">
      {/* Page Title & Back Button (Matching Screenshot 1) */}
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-normal text-foreground tracking-tight">{$ui("Leave Setting")}</h1>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#e2e8f0] hover:bg-[#cbd5e1] text-foreground text-xs font-medium rounded transition-colors cursor-pointer shadow-2xs"
        >
          <i className="ri-arrow-left-line text-xs" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      {/* 7 System Tabs — Matching Screenshot 1 Underline Style */}
      <div className="w-full border-b border-border flex items-center gap-6 overflow-x-auto text-xs font-normal">
        <button
          type="button"
          onClick={() => handleSelectTab("leave_type")}
          className={`pb-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "leave_type"
              ? "text-foreground font-bold border-b-2 border-primary -mb-px"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Leave Type")}</button>

        <button
          type="button"
          onClick={() => handleSelectTab("entitlement_rule")}
          className={`pb-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "entitlement_rule"
              ? "text-foreground font-bold border-b-2 border-primary -mb-px"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Leave Entitlement Rule")}</button>

        <button
          type="button"
          onClick={() => handleSelectTab("blackout_date")}
          className={`pb-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "blackout_date"
              ? "text-foreground font-bold border-b-2 border-primary -mb-px"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Blackout Date Rule")}</button>

        <button
          type="button"
          onClick={() => handleSelectTab("compensatory_rule")}
          className={`pb-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "compensatory_rule"
              ? "text-foreground font-bold border-b-2 border-primary -mb-px"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Compensatory Rule")}</button>

        <button
          type="button"
          onClick={() => handleSelectTab("leave_hourly")}
          className={`pb-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "leave_hourly"
              ? "text-foreground font-bold border-b-2 border-primary -mb-px"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Leave Hourly Rule")}</button>

        <button
          type="button"
          onClick={() => handleSelectTab("approval_flow")}
          className={`pb-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "approval_flow"
              ? "text-foreground font-bold border-b-2 border-primary -mb-px"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Approval Flow")}</button>

        <button
          type="button"
          onClick={() => handleSelectTab("settings")}
          className={`pb-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "settings"
              ? "text-foreground font-bold border-b-2 border-primary -mb-px"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Settings")}</button>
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
                <button
                  type="button"
                  onClick={() => {
                    setShowPeriodDropdown(!showPeriodDropdown);
                    setShowStatusDropdown(false);
                  }}
                  className={`period-dropdown-btn inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all shadow-2xs cursor-pointer ${
                    periodFilter !== "all"
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-white border-input text-foreground hover:border-slate-400"
                  }`}
                >
                  <i
                    className={`ri-equalizer-line text-xs ${
                      periodFilter !== "all"
                        ? "text-white"
                        : "text-primary dark:text-blue-400"
                    }`}
                  />
                  <span>{$ui("Filter")}{periodFilter !== "all" ? $ui(": {{value0}}", { value0: (periodFilter) }) : ""}
                  </span>
                  <i
                    className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
                      showPeriodDropdown ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showPeriodDropdown && (
                  <div
                    id="period-dropdown-menu"
                    className="absolute right-0 mt-2 w-52 bg-white border border-border rounded-2xl shadow-xl py-2 z-40 animate-in fade-in zoom-in-95 duration-100"
                  >
                    <div className="px-3 py-1.5 border-b border-border text-[11px] text-muted-foreground font-bold uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <i className="ri-equalizer-line text-xs text-primary dark:text-blue-400" />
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

                    <div className="p-1 space-y-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setPeriodFilter("all");
                          setShowPeriodDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                          periodFilter === "all"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("All Period Types")}</span>
                        {periodFilter === "all" && (
                          <i className="ri-check-line text-emerald-600 font-bold" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPeriodFilter("daily");
                          setShowPeriodDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                          periodFilter === "daily"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("Daily")}</span>
                        {periodFilter === "daily" && (
                          <i className="ri-check-line text-emerald-600 font-bold" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPeriodFilter("hourly");
                          setShowPeriodDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                          periodFilter === "hourly"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("Hourly")}</span>
                        {periodFilter === "hourly" && (
                          <i className="ri-check-line text-emerald-600 font-bold" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Status Filter Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowStatusDropdown(!showStatusDropdown);
                    setShowPeriodDropdown(false);
                  }}
                  className={`status-dropdown-btn inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all shadow-2xs cursor-pointer ${
                    statusFilter !== "all"
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-white border-input text-foreground hover:border-slate-400"
                  }`}
                >
                  <i className="ri-shield-check-line text-xs" />
                  <span>{$ui("Status")}{statusFilter !== "all" ? $ui(": {{value0}}", { value0: (statusFilter) }) : ""}
                  </span>
                  <i
                    className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
                      showStatusDropdown ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showStatusDropdown && (
                  <div
                    id="status-dropdown-menu"
                    className="absolute right-0 mt-2 w-52 bg-white border border-border rounded-2xl shadow-xl py-2 z-40 animate-in fade-in zoom-in-95 duration-100"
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

                    <div className="p-1 space-y-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("all");
                          setShowStatusDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                          statusFilter === "all"
                            ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                            : "hover:bg-accent text-foreground"
                        }`}
                      >
                        <span>{$ui("All Status")}</span>
                        {statusFilter === "all" && (
                          <i className="ri-check-line text-emerald-600 font-bold" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("active");
                          setShowStatusDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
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
                          <i className="ri-check-line text-emerald-600 font-bold" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("disabled");
                          setShowStatusDropdown(false);
                        }}
                        className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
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
                          <i className="ri-check-line text-emerald-600 font-bold" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {canModify && (
                <button
                  type="button"
                  onClick={onCreateNew}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary text-primary-foreground rounded text-xs font-bold transition-all shadow-xs cursor-pointer ml-auto sm:ml-0"
                >
                  <i className="ri-add-line text-sm" />
                  <span>{$ui("Create Leave Type")}</span>
                </button>
              )}
            </div>
          </div>

          {/* Table Matching Mockup */}
          <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-visible">
            {loading ? (
              <div className="p-8 text-center text-muted-foreground text-xs">
                <i className="ri-loader-4-line animate-spin text-base inline-block mr-1" />{$ui("Loading leave types...")}</div>
            ) : filteredTypes.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-xs">{$ui("No leave types found.")}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-muted border-b border-border text-foreground font-bold">
                    <tr>
                      <th className="py-2.5 px-3.5 text-center w-12">{$ui("No.")}</th>
                      <th className="py-2.5 px-3.5">{$ui("Period Type")}</th>
                      <th className="py-2.5 px-3.5">{$ui("Leave Type Code")}</th>
                      <th className="py-2.5 px-3.5">{$ui("Leave Type Name")}</th>
                      <th className="py-2.5 px-3.5 text-center">{$ui("Total")}</th>
                      <th className="py-2.5 px-3.5 text-center">{$ui("Status")}</th>
                      <th className="py-2.5 px-3.5 text-center w-20">
                        <span className="inline-flex items-center justify-center" title={$ui("Settings")}>
                          <i className="ri-equalizer-line text-sm text-muted-foreground" />
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredTypes.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-accent transition-colors"
                      >
                        {/* No. */}
                        <td className="py-2.5 px-3.5 text-center text-muted-foreground font-semibold">
                          {idx + 1}
                        </td>

                        {/* Period Type */}
                        <td className="py-2.5 px-3.5 capitalize font-medium text-foreground">
                          {item.period_type}
                        </td>

                        {/* Leave Type Code */}
                        <td className="py-2.5 px-3.5 font-bold text-foreground">
                          <span className="px-2 py-0.5 rounded bg-muted font-mono text-[11px]">
                            {item.code}
                          </span>
                        </td>

                        {/* Leave Type Name with Khmer text */}
                        <td className="py-2.5 px-3.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-foreground">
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
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                              item.is_active
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/80"
                                : "bg-muted text-muted-foreground dark:bg-slate-800 dark:text-muted-foreground border border-border"
                            }`}
                          >
                            {item.is_active ? $ui("Active") : $ui("Disabled")}
                          </span>
                        </td>

                        {/* Settings Action Button */}
                        <td className="py-2.5 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => handleOpenSettingsMenu(e, item)}
                            className={`leave-type-settings-btn px-2.5 py-1.5 text-xs font-bold rounded-xl border transition-all shadow-2xs inline-flex items-center gap-1 cursor-pointer ${
                              activeActionItem?.id === item.id
                                ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-foreground"
                                : "bg-white border-border text-foreground hover:border-primary hover:text-primary"
                            }`}
                            title={$ui("Settings")}
                          >
                            <i
                              className={`ri-equalizer-line text-sm ${
                                activeActionItem?.id === item.id
                                  ? "text-white dark:text-foreground"
                                  : "text-primary dark:text-blue-400"
                              }`}
                            />
                            <i
                              className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
                                activeActionItem?.id === item.id ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* FIXED VIEWPORT ACTION MENU FOR TAB 1 (Immune to table clipping) */}
          {activeActionItem && menuCoords && (
            <div
              id="leave-type-action-menu"
              style={{
                position: "fixed",
                top: menuCoords.openUpward ? "auto" : `${menuCoords.top}px`,
                bottom: menuCoords.openUpward
                  ? `${window.innerHeight - menuCoords.top}px`
                  : "auto",
                left: `${menuCoords.left}px`,
                width: "280px",
              }}
              className="z-[9999] bg-white border border-border rounded-2xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left select-none ring-1 ring-black/10 dark:ring-white/10"
            >
              {/* Header indicator */}
              <div className="px-3 py-2 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-xs text-foreground">
                    {activeActionItem.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      activeActionItem.is_active
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                        : "bg-muted text-muted-foreground border border-border"
                    }`}
                  >
                    {activeActionItem.is_active ? $ui("Active") : $ui("Disabled")}
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{$ui("Leave Type")}</span>
              </div>

              <div className="p-1 space-y-0.5">
                {/* Action 1: View */}
                <button
                  type="button"
                  onClick={() => {
                    setViewRuleType(activeActionItem);
                    setActiveActionItem(null);
                    setMenuCoords(null);
                  }}
                  className="w-full px-2.5 py-2 text-left text-foreground hover:bg-accent rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <i className="ri-eye-line text-sm" />
                  </div>
                  <span className="whitespace-nowrap font-medium text-foreground">{$ui("view this leave entitlement rule")}</span>
                </button>

                {/* Action 2: Edit */}
                <button
                  type="button"
                  onClick={() => {
                    const item = activeActionItem;
                    setActiveActionItem(null);
                    setMenuCoords(null);
                    onEdit(item);
                  }}
                  className="w-full px-2.5 py-2 text-left text-foreground hover:bg-accent rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
                >
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <i className="ri-edit-line text-sm" />
                  </div>
                  <span className="whitespace-nowrap font-medium text-foreground">{$ui("edit this leave entitlement rule")}</span>
                </button>

                {/* Action 3: Inactive / Active */}
                <button
                  type="button"
                  onClick={() => {
                    const item = activeActionItem;
                    setActiveActionItem(null);
                    setMenuCoords(null);
                    onToggleActive(item);
                  }}
                  className="w-full px-2.5 py-2 text-left text-foreground hover:bg-accent rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                      activeActionItem.is_active
                        ? "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
                        : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    <i
                      className={
                        activeActionItem.is_active
                          ? "ri-toggle-line text-sm"
                          : "ri-toggle-fill text-sm"
                      }
                    />
                  </div>
                  <span className="whitespace-nowrap font-medium text-foreground">
                    {activeActionItem.is_active ? $ui("inactive") : $ui("active")}{$ui("this leave entitlement rule")}</span>
                </button>

                <div className="my-1 border-t border-border" />

                {/* Action 4: Delete */}
                <button
                  type="button"
                  onClick={() => {
                    const item = activeActionItem;
                    setActiveActionItem(null);
                    setMenuCoords(null);
                    onDelete(item.id, item.name);
                  }}
                  className="w-full px-2.5 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
                >
                  <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <i className="ri-delete-bin-line text-sm" />
                  </div>
                  <span className="whitespace-nowrap font-semibold text-rose-600 dark:text-rose-400">{$ui("delete this leave entitlement rule")}</span>
                </button>
              </div>
            </div>
          )}

          {/* AL System Section — Exactly Matching the Mockup's 3 Rule Boxes */}
          <div className="pt-2">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-extrabold text-sm text-foreground uppercase tracking-wider">{$ui("AL System")}</span>
              <div className="h-0.5 flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
              {/* Box 1: Core AL Rules */}
              <div className="md:col-span-4 p-3.5 bg-white border border-border rounded-xl space-y-2 shadow-2xs">
                <div className="font-bold text-primary dark:text-blue-300 flex items-center gap-1.5">
                  <i className="ri-shield-check-line text-sm" />
                  <span>{$ui("Annual Leave Policies")}</span>
                </div>
                <ul className="space-y-1.5 text-foreground font-medium leading-relaxed">
                  <li className="flex items-start gap-1.5">
                    <span className="text-muted-foreground font-bold">•</span>
                    <span><strong>{$ui("prorate")}</strong>{$ui(": based on joining and exit dates.")}</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-muted-foreground font-bold">•</span>
                    <span><strong>{$ui("not allow for these contract types")}</strong>{" "}{$ui("(Probation, Internship...)")}</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-muted-foreground font-bold">•</span>
                    <span>{$ui("when update")}<strong>{$ui("pass probation")}</strong>{" "}{$ui("staff have AL balance from start month to current month estimate")}{" "}<strong>{$ui("4.5 days")}</strong>
                    </span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-muted-foreground font-bold">•</span>
                    <span><strong>{$ui("not allowance negative balance")}</strong></span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="text-muted-foreground font-bold">•</span>
                    <span><strong>{$ui("use monthly balance")}</strong>{" "}{$ui("accumulation")}</span>
                  </li>
                </ul>
              </div>

              {/* Box 2: Prorate Calculation & Join/Exit Examples */}
              <div className="md:col-span-5 p-3.5 bg-white border border-border rounded-xl space-y-2 shadow-2xs">
                <div className="font-bold text-primary dark:text-blue-300 flex items-center gap-1.5">
                  <i className="ri-calculator-line text-sm" />
                  <span>{$ui("Prorate Calculation & Examples")}</span>
                </div>
                <div className="space-y-2 text-foreground leading-relaxed">
                  <p>
                    <strong>{$ui("Compensable days from probation to end of month")}</strong>{$ui(": 1 month = 1.5 days, counted directly from joining date with auto-confirmation.")}</p>
                  <div className="p-2 rounded-lg bg-blue-50/60 dark:bg-slate-800/80 border border-blue-100 dark:border-slate-700 font-mono text-[11px] space-y-1">
                    <p className="font-semibold text-foreground">
                      <strong>{$ui("Compensable days formula")}</strong>:
                    </p>
                    <p className="text-foreground">{$ui("• < 15 days =")}<strong>{$ui("0 days")}</strong>
                    </p>
                    <p className="text-foreground">{$ui("• 15 to 20 days =")}<strong>{$ui("1 day")}</strong>
                    </p>
                    <p className="text-foreground">{$ui("• &ge; 21 days =")}<strong>{$ui("1.5 days")}</strong>
                    </p>
                  </div>
                  <p className="text-[11.5px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-1.5 rounded border border-amber-200/80">
                    <strong>{$ui("Exit")}</strong>{$ui(": AL prorate too — if last day on 15th, they get only")}{" "}<strong>{$ui("1 day")}</strong>{$ui("of AL.")}</p>
                </div>
              </div>

              {/* Box 3: Formula of Prorate AL */}
              <div className="md:col-span-3 p-3.5 bg-white border border-border rounded-xl space-y-2 shadow-2xs">
                <div className="font-bold text-primary dark:text-blue-300 flex items-center gap-1.5">
                  <i className="ri-function-line text-sm" />
                  <span>{$ui("Formula of Prorate AL")}</span>
                </div>
                <div className="space-y-2 pt-1 font-mono text-xs">
                  <div className="p-2 bg-muted rounded-lg border border-border space-y-1.5">
                    <div className="flex justify-between items-center text-foreground">
                      <span>{$ui("• &ge; 21 days:")}</span>
                      <span className="font-bold text-emerald-600">{$ui("1.5 days")}</span>
                    </div>
                    <div className="flex justify-between items-center text-foreground">
                      <span>{$ui("• 15 to 20 days:")}</span>
                      <span className="font-bold text-blue-600">{$ui("1.0 day")}</span>
                    </div>
                    <div className="flex justify-between items-center text-foreground">
                      <span>{$ui("• < 15 days:")}</span>
                      <span className="font-bold text-muted-foreground">{$ui("0 days")}</span>
                    </div>
                  </div>
                  <p className="text-[10.5px] font-sans text-muted-foreground">{$ui("Accumulation: 1.5 days/month counted from joining date (auto-confirmed).")}</p>
                </div>
              </div>
            </div>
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

          {/* Statutory Allowances Guidelines Reference */}
          <div className="p-4 bg-white rounded-2xl border border-border shadow-2xs space-y-3">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <i className="ri-scales-3-line text-primary text-lg" />
              <span>{$ui("Leave Entitlement Rules & Statutory Allowances")}</span>
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">{$ui("Based on the Kingdom of Cambodia Labour Law (Articles 166, 171, 182) and Company Internal HR Regulations.")}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-xl border border-border bg-muted space-y-2">
                <h3 className="font-bold text-xs text-foreground">{$ui("Annual Leave Accrual & Seniority (Art. 166)")}</h3>
                <p className="text-xs text-foreground">{$ui("Standard entitlement is")}<strong>{$ui("18 working days/year")}</strong>{$ui(". An additional")}{" "}<strong>{$ui("+1 day")}</strong>{" "}{$ui("is awarded for every")}{" "}<strong>{$ui("3 years of continuous service")}</strong>{$ui("with the company.")}</p>
              </div>

              <div className="p-3.5 rounded-xl border border-border bg-muted space-y-2">
                <h3 className="font-bold text-xs text-foreground">{$ui("Special Statutory Leave (Art. 171)")}</h3>
                <p className="text-xs text-foreground">{$ui("Employees are entitled to up to")}<strong>{$ui("7 days")}</strong>{$ui("for special family events (marriage of employee, childbirth by spouse, marriage of children, bereavement of spouse/children/parents). Supporting documentation required.")}</p>
              </div>

              <div className="p-3.5 rounded-xl border border-border bg-muted space-y-2">
                <h3 className="font-bold text-xs text-foreground">{$ui("Maternity Leave (Art. 182)")}</h3>
                <p className="text-xs text-foreground">{$ui("Female staff with at least 1 year continuous service are granted")}<strong>{$ui("90 continuous days")}</strong>{$ui("of maternity leave at 50% statutory wage.")}</p>
              </div>

              <div className="p-3.5 rounded-xl border border-border bg-muted space-y-2">
                <h3 className="font-bold text-xs text-foreground">{$ui("Sick Leave & Hospitalization")}</h3>
                <p className="text-xs text-foreground">{$ui("Up to")}<strong>{$ui("30 calendar days")}</strong>{$ui("with official medical certificate. Prolonged sick leave beyond 30 days requires hospital admission proof and Division Director approval.")}</p>
              </div>
            </div>
          </div>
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
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-100">
          <div className="bg-white border border-border rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground font-mono font-bold text-xs">
                  {viewRuleType.code}
                </span>
                <h3 className="font-bold text-sm text-foreground">{$ui("Leave Entitlement Rule")}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewRuleType(null)}
                className="w-7 h-7 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
              >
                <i className="ri-close-line text-lg" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="font-medium text-muted-foreground">{$ui("Leave Type Name:")}</span>
                <p className="font-bold text-sm text-foreground mt-0.5">
                  {viewRuleType.name}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 rounded-xl bg-muted border border-border">
                  <span className="text-[10.5px] text-muted-foreground font-medium">{$ui("Period Type")}</span>
                  <p className="font-bold text-foreground capitalize mt-0.5">
                    {viewRuleType.period_type}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-muted border border-border">
                  <span className="text-[10.5px] text-muted-foreground font-medium">{$ui("Rate Multiplier")}</span>
                  <p className="font-bold text-foreground mt-0.5">
                    {viewRuleType.rate}x
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-muted border border-border space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Gender Eligibility:")}</span>
                  <span className="font-bold capitalize text-foreground">
                    {viewRuleType.eligible_for === "both" ? $ui("All Genders") : $ui("{{value0}} Only", { value0: (viewRuleType.eligible_for) })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Medical Attachment Required:")}</span>
                  <span className="font-bold text-foreground">
                    {viewRuleType.require_attachment ? $ui("Yes (Mandatory)") : $ui("Optional")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Advance Notice Required:")}</span>
                  <span className="font-bold text-foreground">
                    {viewRuleType.request_in_advance ? $ui("Yes") : $ui("No")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Restricted Contracts:")}</span>
                  <span className="font-bold text-foreground">
                    {viewRuleType.excluded_contract_types?.length
                      ? viewRuleType.excluded_contract_types.join(", ")
                      : $ui("None (All Allowed)")}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setViewRuleType(null)}
                className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs cursor-pointer"
              >{$ui("Close")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
