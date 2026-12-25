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
import { matchesEntitlementTarget } from "../../utils/leaveEntitlementRuleBand";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { SettingsActionMenu, type SettingsActionItem } from "./SettingsActionMenu";

interface LeaveEntitlementRulesTabContentProps {
  canModify?: boolean;
  employees?: EntitlementEmployee[];
  availableLeaveCodes?: string[];
}

export const LeaveEntitlementRulesTabContent: React.FC<LeaveEntitlementRulesTabContentProps> = ({
  canModify = true,
  employees = [],
  availableLeaveCodes = ["AL", "SL", "SP", "ML", "CL", "UL", "PL"],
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

  // Count real employees that match each rule's target criteria
  const ruleEmployeeCount = useCallback(
    (rule: LeaveEntitlementRule | null | undefined): number => {
      if (!rule) return 0;
      const criteria = rule.target_criteria;
      if (!criteria?.type) return employees.length;
      return employees.filter((emp) =>
        matchesEntitlementTarget(criteria.type, criteria.values || [], emp)
      ).length;
    },
    [employees]
  );

  // Load rules from service
  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      setRules(await fetchLeaveEntitlementRules());
    } finally {
      setLoading(false);
    }
  }, []);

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
                          {ruleEmployeeCount(r)}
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
                      {ruleEmployeeCount(item)}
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
                      <SettingsActionMenu
                        menuId={`entitlement-rule-action-menu-${item.id}`}
                        triggerTitle={$ui("Settings")}
                        actionLabel={`${$ui("Rule")} ${$ui("Actions")}`}
                        items={[
                          {
                            key: "view",
                            label: $ui("View this leave entitlement rule"),
                            icon: "ri-eye-line",
                            onSelect: () => setModalState({ open: true, mode: "view", rule: item }),
                          },
                          {
                            key: "edit",
                            label: $ui("Edit this leave entitlement rule"),
                            icon: "ri-edit-line",
                            onSelect: () => setModalState({ open: true, mode: "edit", rule: item }),
                          },
                          {
                            key: "toggle",
                            label: $ui(item.status === "Active" ? "Inactive this leave entitlement rule" : "Active this leave entitlement rule"),
                            icon: item.status === "Active" ? "ri-toggle-line" : "ri-toggle-fill",
                            onSelect: () => handleToggleStatus(item.id),
                          },
                          {
                            key: "delete",
                            label: $ui("Delete this leave entitlement rule"),
                            icon: "ri-delete-bin-line",
                            destructive: true,
                            onSelect: () => handleDeleteRule(item.id, item.code),
                          },
                        ] satisfies SettingsActionItem[]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
        totalEmployeesCount={ruleEmployeeCount(modalState.rule)}
        onClose={() => setModalState({ open: false, mode: "view", rule: null })}
        onSave={handleSaveRule}
      />
    </div>
  );
};
