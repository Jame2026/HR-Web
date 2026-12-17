import React, { useEffect, useMemo, useState } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveTypeRuleModal } from "./LeaveTypeRuleModal";
import { SettingsActionMenu, type SettingsActionItem } from "./SettingsActionMenu";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface LeaveTypeTabContentProps {
  leaveTypes: LeaveTypeSetting[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  canModify?: boolean;
  onCreateNew: () => void;
  onEdit: (type: LeaveTypeSetting) => void;
  onDelete: (id: string, name: string) => void;
  onToggleActive: (type: LeaveTypeSetting) => void;
}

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

export const LeaveTypeTabContent: React.FC<LeaveTypeTabContentProps> = ({
  leaveTypes,
  loading,
  searchQuery,
  setSearchQuery,
  canModify = false,
  onCreateNew,
  onEdit,
  onDelete,
  onToggleActive,
}) => {
  const $ui = useAppUiText();
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("all");
  const [periodFilter, setPeriodFilter] = useState<"all" | "daily" | "hourly">("all");
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [viewRuleType, setViewRuleType] = useState<LeaveTypeSetting | null>(null);

  useEffect(() => {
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

  const periodOptions: Array<{ value: "all" | "daily" | "hourly"; label: string }> = [
    { value: "all", label: $ui("All Period Types") },
    { value: "daily", label: $ui("Daily") },
    { value: "hourly", label: $ui("Hourly") },
  ];

  return (
    <div className="space-y-4 font-sans">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            placeholder={$ui("Search")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-8 py-2 bg-white border border-input rounded-xl text-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 shadow-2xs transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={$ui("Clear search")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground w-4 h-4 rounded-full flex items-center justify-center cursor-pointer text-xs"
            >
              <i className="ri-close-line" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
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
                className="absolute right-0 mt-2 w-64 bg-white border border-border rounded-2xl shadow-xl py-2 z-40 animate-in fade-in zoom-in-95 duration-100"
              >
                <div className="px-3 py-1.5 border-b border-border flex items-center justify-between text-[11px] text-muted-foreground font-bold uppercase tracking-wider">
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
                  {periodOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setPeriodFilter(option.value);
                        setShowPeriodDropdown(false);
                      }}
                      className={`w-full px-3 py-2 text-left rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                        periodFilter === option.value
                          ? "bg-blue-50 dark:bg-blue-950/60 text-primary dark:text-blue-300 font-bold"
                          : "hover:bg-accent text-foreground"
                      }`}
                    >
                      <span>{option.label}</span>
                      {periodFilter === option.value && (
                        <AppIcon className="ri-check-line text-emerald-600 font-bold size-3.5" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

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
              className="text-xs font-semibold gap-1.5 ml-1"
            >
              <AppIcon className="ri-add-line size-4" />
              <span>{$ui("Create Leave Type")}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border shadow-xs min-h-[220px]">
        {loading ? (
          <div className="p-12 text-center text-muted-foreground text-xs">
            <i className="ri-loader-4-line animate-spin text-base inline-block mr-1" />{$ui("Loading leave types...")}
          </div>
        ) : filteredTypes.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-xs space-y-2">
            <i className="ri-inbox-line text-2xl text-slate-300 block" />
            <p className="font-semibold text-foreground">{$ui("No leave types found.")}</p>
            {(searchQuery || statusFilter !== "all" || periodFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setPeriodFilter("all");
                }}
                className="text-xs text-primary hover:underline font-bold cursor-pointer"
              >
                {$ui("Clear all filters")}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-muted border-b border-border text-foreground font-bold">
                <tr>
                  <th className="py-3 px-4 text-center w-12">{$ui("No.")}</th>
                  <th className="py-3 px-4">{$ui("Period Type")}</th>
                  <th className="py-3 px-4">{$ui("Leave Type Code")}</th>
                  <th className="py-3 px-4">{$ui("Leave Type Name")}</th>
                  <th className="py-3 px-4 text-center">{$ui("Total")}</th>
                  <th className="py-3 px-4 text-center">{$ui("Status")}</th>
                  <th className="py-3 px-4 text-center w-20">
                    <span className="inline-flex items-center justify-center" title={$ui("Settings")}>
                      <i className="ri-equalizer-line text-sm text-muted-foreground" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredTypes.map((item, idx) => {
                  const actionItems: SettingsActionItem[] = [
                    {
                      key: "view",
                      label: $ui("view this leave type"),
                      icon: "ri-eye-line",
                      tone: "blue",
                      onSelect: () => setViewRuleType(item),
                    },
                    {
                      key: "edit",
                      label: $ui("edit this leave type"),
                      icon: "ri-edit-line",
                      tone: "indigo",
                      onSelect: () => onEdit(item),
                    },
                    {
                      key: "toggle",
                      label: `${item.is_active ? $ui("inactive") : $ui("active")} ${$ui("this leave type")}`,
                      icon: item.is_active ? "ri-toggle-line" : "ri-toggle-fill",
                      tone: item.is_active ? "amber" : "emerald",
                      onSelect: () => onToggleActive(item),
                    },
                    {
                      key: "delete",
                      label: $ui("delete this leave type"),
                      icon: "ri-delete-bin-line",
                      tone: "rose",
                      destructive: true,
                      onSelect: () => onDelete(item.id, item.name),
                    },
                  ];

                  return (
                    <tr key={item.id} className="hover:bg-accent transition-colors">
                      <td className="py-3 px-4 text-center text-muted-foreground font-semibold">
                        {idx + 1}
                      </td>

                      <td className="py-3 px-4 capitalize font-medium text-foreground">
                        {item.period_type}
                      </td>

                      <td className="py-3 px-4 font-mono text-[11px] text-foreground">
                        {item.code}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">{item.name}</span>
                          {item.require_attachment && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block shrink-0"
                              title={$ui("Requires attachment / medical cert")}
                            />
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center font-bold text-foreground font-mono">
                        1
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold ${
                            item.is_active
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/80"
                              : "bg-muted text-muted-foreground dark:bg-slate-800 dark:text-muted-foreground border border-border"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_active ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          {item.is_active ? $ui("Active") : $ui("Disabled")}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center">
                        <SettingsActionMenu
                          menuId={`leave-type-action-menu-${item.id}`}
                          triggerTitle={$ui("Settings")}
                          actionLabel={`${$ui("Leave Type")} ${$ui("Actions")}`}
                          header={
                            <>
                              <span className="font-extrabold text-xs text-foreground">
                                {item.code}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  item.is_active
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                                    : "bg-muted text-muted-foreground border border-border"
                                }`}
                              >
                                {item.is_active ? $ui("Active") : $ui("Disabled")}
                              </span>
                            </>
                          }
                          items={actionItems}
                          dividerBeforeKey="delete"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {viewRuleType && (
        <LeaveTypeRuleModal type={viewRuleType} onClose={() => setViewRuleType(null)} />
      )}
    </div>
  );
};
