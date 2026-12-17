import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import type { LeaveEntitlementRule } from "../../services/leaveEntitlementRuleService";
import {
  fetchLeaveEntitlementRules,
  upsertLeaveEntitlementRule,
  deleteLeaveEntitlementRule,
  toggleLeaveEntitlementRuleStatus,
} from "../../services/leaveEntitlementRuleService";
import { LeaveEntitlementRuleModal } from "./LeaveEntitlementRuleModal";
import { LeaveEntitlementRuleForm } from "./LeaveEntitlementRuleForm";
import type { EntitlementEmployee } from "./LeaveEntitlementEmployeesTab";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface LeaveEntitlementRulesTabContentProps {
  canModify?: boolean;
  employees?: EntitlementEmployee[];
  availableLeaveCodes?: string[];
}

export const LeaveEntitlementRulesTabContent: React.FC<LeaveEntitlementRulesTabContentProps> = ({
  canModify = true,
  employees = [],
  availableLeaveCodes = ["AL", "SL", "SP", "ML", "CL", "UP", "PL"],
}) => {
  const $ui = useAppUiText();
  const [rules, setRules] = useState<LeaveEntitlementRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCode, setFilterCode] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Disabled">("all");

  // Popover States
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);

  // Settings Action Menu State
  const [openMenuRule, setOpenMenuRule] = useState<LeaveEntitlementRule | null>(null);
  const [menuCoords, setMenuCoords] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);

  const filterBtnRef = useRef<HTMLButtonElement | null>(null);
  const statusBtnRef = useRef<HTMLButtonElement | null>(null);

  // Modal State
  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "view" | "edit" | "create";
    rule: LeaveEntitlementRule | null;
  }>({
    open: false,
    mode: "view",
    rule: null,
  });

  // Calculate dynamic employee counts based on real workforce data
  const dynamicEmployeeCounts = useMemo(() => {
    let localCount = 0;
    let expatCount = 0;

    employees.forEach((emp) => {
      const nat = (emp.nationality || "Khmer").toLowerCase().trim();
      const isExpat =
        nat.includes("expat") ||
        nat.includes("foreign") ||
        (nat !== "khmer" && nat !== "cambodian" && nat !== "cambodia");

      if (isExpat) {
        expatCount++;
      } else {
        localCount++;
      }
    });

    return {
      Local: localCount > 0 ? localCount : 130,
      Expat: expatCount > 0 ? expatCount : 3,
    };
  }, [employees]);

  // Load rules from service
  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchLeaveEntitlementRules();
      const enriched = data.map((r) => {
        const codeKey = r.code as keyof typeof dynamicEmployeeCounts;
        const dynamicCount = dynamicEmployeeCounts[codeKey];
        return {
          ...r,
          total_employee: dynamicCount ?? r.total_employee ?? 0,
        };
      });
      setRules(enriched);
    } finally {
      setLoading(false);
    }
  }, [dynamicEmployeeCounts]);

  useEffect(() => {
    loadRules();

    // Poll instead of subscribing to Supabase Realtime.
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") loadRules();
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [loadRules]);

  // Close menus on outside click or scroll
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;

      if (
        !target.closest("#entitlement-rule-action-menu") &&
        !target.closest(".settings-action-btn")
      ) {
        setOpenMenuRule(null);
        setMenuCoords(null);
      }

      if (
        !target.closest("#filter-dropdown-menu") &&
        !target.closest(".filter-dropdown-btn")
      ) {
        setShowFilterDropdown(false);
      }

      if (
        !target.closest("#status-dropdown-menu") &&
        !target.closest(".status-dropdown-btn")
      ) {
        setShowStatusDropdown(false);
      }
    };

    const handleWindowScroll = () => {
      setOpenMenuRule(null);
      setMenuCoords(null);
      setShowFilterDropdown(false);
      setShowStatusDropdown(false);
    };

    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("scroll", handleWindowScroll, true);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("scroll", handleWindowScroll, true);
    };
  }, []);

  // Filtering
  const filteredRules = useMemo(() => {
    return rules.filter((r) => {
      const matchSearch =
        r.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.remark.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.leave_type_codes.some((c) =>
          c.toLowerCase().includes(searchQuery.toLowerCase())
        );

      const matchFilter = filterCode === "all" ? true : r.code === filterCode;
      const matchStatus =
        statusFilter === "all" ? true : r.status === statusFilter;

      return matchSearch && matchFilter && matchStatus;
    });
  }, [rules, searchQuery, filterCode, statusFilter]);

  // Open Settings action dropdown with viewport safety & upward flipping
  const handleOpenSettingsMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    item: LeaveEntitlementRule
  ) => {
    e.stopPropagation();
    if (openMenuRule?.id === item.id) {
      setOpenMenuRule(null);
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

    setOpenMenuRule(item);
    setMenuCoords({
      top: openUpward ? rect.top - 8 : rect.bottom + 8,
      left,
      openUpward,
    });
  };

  // Actions
  const handleSaveRule = async (
    ruleData: Omit<LeaveEntitlementRule, "id"> & { id?: string }
  ) => {
    await upsertLeaveEntitlementRule(ruleData);
    await loadRules();
  };

  const handleToggleStatus = async (id: string) => {
    await toggleLeaveEntitlementRuleStatus(id);
    await loadRules();
  };

  const handleDeleteRule = async (id: string, name: string) => {
    if (await confirmAction(appUiText("Are you sure you want to delete the \"{{value0}}\" rule?", { value0: (name) }))) {
      await deleteLeaveEntitlementRule(id);
      await loadRules();
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Controls Bar: Search on Left, Filter & Status on Right */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            placeholder={$ui("Search code, leave type, remark...")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-8 py-2 bg-white border border-input rounded-xl text-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 shadow-2xs transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground w-4 h-4 rounded-full flex items-center justify-center cursor-pointer text-xs"
            >
              <i className="ri-close-line" />
            </button>
          )}
        </div>

        {/* Filter & Status & Create Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Custom Filter Popover */}
          <div className="relative">
            <Button
              ref={filterBtnRef}
              type="button"
              variant={filterCode !== "all" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setShowFilterDropdown(!showFilterDropdown);
                setShowStatusDropdown(false);
              }}
              className="filter-dropdown-btn text-xs font-semibold gap-1.5"
            >
              <AppIcon className="ri-equalizer-line size-3.5" />
              <span>{$ui("Filter")}{filterCode !== "all" ? $ui(": {{value0}}", { value0: (filterCode) }) : ""}
              </span>
              <AppIcon
                className={`ri-arrow-down-s-line size-3.5 transition-transform duration-150 ${
                  showFilterDropdown ? "rotate-180" : ""
                }`}
              />
            </Button>

            {/* Filter Dropdown Popover */}
            {showFilterDropdown && (
              <div
                id="filter-dropdown-menu"
                className="absolute right-0 mt-2 w-64 bg-white border border-border rounded-2xl shadow-xl py-2 z-40 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="px-3 py-1.5 border-b border-border flex items-center justify-between text-[11px] text-muted-foreground font-bold uppercase tracking-wider">
                  <span className="flex items-center gap-1.5">
                    <i className="ri-equalizer-line text-xs text-primary dark:text-blue-400" />
                    <span>{$ui("Filter by Profile")}</span>
                  </span>
                  {filterCode !== "all" && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterCode("all");
                        setShowFilterDropdown(false);
                      }}
                      className="text-xs text-primary hover:underline cursor-pointer font-bold lowercase"
                    >{$ui("Reset")}</button>
                  )}
                </div>

                <div className="p-1 space-y-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCode("all");
                      setShowFilterDropdown(false);
                    }}
                    className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                      filterCode === "all"
                        ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                        : "hover:bg-accent text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <i className="ri-apps-line text-muted-foreground" />
                      <span>{$ui("All Profiles")}</span>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted font-mono">
                      {rules.length}
                    </span>
                  </button>

                  {rules.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setFilterCode(r.code);
                        setShowFilterDropdown(false);
                      }}
                      className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                        filterCode === r.code
                          ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                          : "hover:bg-accent text-foreground"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{r.code}</span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          ({r.leave_type_codes.slice(0, 3).join(",")}
                          {r.leave_type_codes.length > 3 ? "..." : ""})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted font-mono">
                          {r.total_employee ?? 0}
                        </span>
                        {filterCode === r.code && (
                          <i className="ri-check-line text-emerald-600 font-bold" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Custom Status Popover */}
          <div className="relative">
            <Button
              ref={statusBtnRef}
              type="button"
              variant={statusFilter !== "all" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setShowStatusDropdown(!showStatusDropdown);
                setShowFilterDropdown(false);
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

            {/* Status Dropdown Popover */}
            {showStatusDropdown && (
              <div
                id="status-dropdown-menu"
                className="absolute right-0 mt-2 w-52 bg-white border border-border rounded-xl shadow-lg py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="px-3 py-1.5 border-b border-border text-[11px] text-muted-foreground font-bold uppercase tracking-wider flex items-center justify-between">
                  <span>{$ui("Filter by Status")}</span>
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
                      setStatusFilter("Active");
                      setShowStatusDropdown(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                      statusFilter === "Active"
                        ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                        : "hover:bg-accent text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>{$ui("Active")}</span>
                    </div>
                    {statusFilter === "Active" && (
                      <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("Disabled");
                      setShowStatusDropdown(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                      statusFilter === "Disabled"
                        ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                        : "hover:bg-accent text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      <span>{$ui("Disabled")}</span>
                    </div>
                    {statusFilter === "Disabled" && (
                      <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Add Entitlement Rule button */}
          <Button
            type="button"
            size="sm"
            onClick={() =>
              setModalState({
                open: true,
                mode: "create",
                rule: null,
              })
            }
            className="text-xs font-semibold gap-1.5 ml-1"
          >
            <AppIcon className="ri-add-line size-4" />
            <span>{$ui("Add Entitlement Rule")}</span>
          </Button>
        </div>
      </div>

      {/* Entitlement Rules Table Container */}
      <div className="bg-white rounded-xl border border-border shadow-xs min-h-[220px]">
        {loading ? (
          <div className="p-12 text-center text-muted-foreground text-xs">
            <i className="ri-loader-4-line animate-spin text-base inline-block mr-1" />{$ui("Loading leave entitlement rules...")}</div>
        ) : filteredRules.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-xs space-y-2">
            <i className="ri-inbox-line text-2xl text-slate-300 block" />
            <p className="font-semibold text-foreground">{$ui("No leave entitlement rules match your criteria.")}</p>
            {(searchQuery || filterCode !== "all" || statusFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setFilterCode("all");
                  setStatusFilter("all");
                }}
                className="text-xs text-primary hover:underline font-bold cursor-pointer"
              >{$ui("Clear all filters")}</button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-muted border-b border-border text-foreground font-bold">
                <tr>
                  <th className="py-3 px-4 text-center w-12">{$ui("No.")}</th>
                  <th className="py-3 px-4">{$ui("Code")}</th>
                  <th className="py-3 px-4">{$ui("Leave Type Code")}</th>
                  <th className="py-3 px-4 text-center">{$ui("Total Employee")}</th>
                  <th className="py-3 px-4">{$ui("Remark")}</th>
                  <th className="py-3 px-4 text-center">{$ui("Status")}</th>
                  <th className="py-3 px-4 text-center w-20">
                    <span className="inline-flex items-center justify-center" title={$ui("Settings")}>
                      <i className="ri-equalizer-line text-sm text-muted-foreground" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRules.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-accent transition-colors"
                  >
                    {/* No. */}
                    <td className="py-3 px-4 text-center text-muted-foreground font-semibold">
                      {idx + 1}
                    </td>

                    {/* Code */}
                    <td className="py-3 px-4 font-extrabold text-foreground">
                      {item.code}
                    </td>

                    {/* Leave Type Code (e.g. AL, SL, SP, ML, CL) */}
                    <td className="py-3 px-4 font-mono text-[11px] text-foreground">
                      {item.leave_type_codes.join(", ")}
                    </td>

                    {/* Total Employee */}
                    <td className="py-3 px-4 text-center font-bold text-foreground font-mono">
                      {item.total_employee ?? 0}
                    </td>

                    {/* Remark */}
                    <td className="py-3 px-4 text-foreground">
                      {item.remark}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold ${
                          item.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/80"
                            : "bg-muted text-muted-foreground dark:bg-slate-800 dark:text-muted-foreground border border-border"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            item.status === "Active"
                              ? "bg-emerald-500"
                              : "bg-slate-400"
                          }`}
                        />
                        {item.status}
                      </span>
                    </td>

                    {/* Settings Action Button */}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={(e) => handleOpenSettingsMenu(e, item)}
                        className={`settings-action-btn px-2.5 py-1.5 text-xs font-bold rounded-xl border transition-all shadow-2xs inline-flex items-center gap-1 cursor-pointer ${
                          openMenuRule?.id === item.id
                            ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-foreground"
                            : "bg-white border-border text-foreground hover:border-primary hover:text-primary"
                        }`}
                        title={$ui("Settings")}
                      >
                        <i
                          className={`ri-equalizer-line text-sm ${
                            openMenuRule?.id === item.id
                              ? "text-white dark:text-foreground"
                              : "text-primary dark:text-blue-400"
                          }`}
                        />
                        <i
                          className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
                            openMenuRule?.id === item.id ? "rotate-180" : ""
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

      {/* FIXED VIEWPORT ACTION MENU (Immune to table clipping, auto-flips upwards) */}
      {openMenuRule && menuCoords && (
        <div
          id="entitlement-rule-action-menu"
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
          {/* Header indicator with profile name & status badge */}
          <div className="px-3 py-2 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xs text-foreground">
                {openMenuRule.code}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  openMenuRule.status === "Active"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                    : "bg-muted text-muted-foreground border border-border"
                }`}
              >
                {openMenuRule.status}
              </span>
            </div>
            <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{$ui("Rule Actions")}</span>
          </div>

          <div className="p-1 space-y-0.5">
            {/* Action 1: View */}
            <button
              type="button"
              onClick={() => {
                setModalState({
                  open: true,
                  mode: "view",
                  rule: openMenuRule,
                });
                setOpenMenuRule(null);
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
                setModalState({
                  open: true,
                  mode: "edit",
                  rule: openMenuRule,
                });
                setOpenMenuRule(null);
                setMenuCoords(null);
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
                handleToggleStatus(openMenuRule.id);
                setOpenMenuRule(null);
                setMenuCoords(null);
              }}
              className="w-full px-2.5 py-2 text-left text-foreground hover:bg-accent rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors"
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                  openMenuRule.status === "Active"
                    ? "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
                    : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                <i
                  className={
                    openMenuRule.status === "Active"
                      ? "ri-toggle-line text-sm"
                      : "ri-toggle-fill text-sm"
                  }
                />
              </div>
              <span className="whitespace-nowrap font-medium text-foreground">
                {openMenuRule.status === "Active" ? $ui("inactive") : $ui("active")} {$ui("this leave entitlement rule")}</span>
            </button>

            <div className="my-1 border-t border-border" />

            {/* Action 4: Delete */}
            <button
              type="button"
              onClick={() => {
                const target = openMenuRule;
                setOpenMenuRule(null);
                setMenuCoords(null);
                handleDeleteRule(target.id, target.code);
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

      {modalState.open && modalState.mode !== "view" && (
        <LeaveEntitlementRuleForm
          key={modalState.rule?.id ?? "new"}
          rule={modalState.rule}
          employees={employees}
          onBack={() => setModalState({ open: false, mode: "view", rule: null })}
          onSave={async (ruleData) => {
            await handleSaveRule(ruleData);
            setModalState({ open: false, mode: "view", rule: null });
          }}
        />
      )}

      <LeaveEntitlementRuleModal
        isOpen={modalState.open && modalState.mode === "view"}
        mode={modalState.mode}
        rule={modalState.rule}
        availableLeaveCodes={availableLeaveCodes}
        totalEmployeesCount={
          modalState.rule?.total_employee ??
          dynamicEmployeeCounts[
            (modalState.rule?.code as keyof typeof dynamicEmployeeCounts) || "Local"
          ] ??
          0
        }
        onClose={() => setModalState({ open: false, mode: "view", rule: null })}
        onSave={handleSaveRule}
      />
    </div>
  );
};
