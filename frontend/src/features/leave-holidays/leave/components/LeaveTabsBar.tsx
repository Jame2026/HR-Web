import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { usePermissions } from "@/features/auth";

interface LeaveTabsBarProps {
  activeTab: "requests" | "balances" | "calendar";
  setActiveTab: (tab: "requests" | "balances" | "calendar") => void;
  pendingCount: number;
  onLeaveTodayCount: number;
  onOpenHolidaysModal?: () => void;
  holidayCount?: number;
  isSuperAdmin?: boolean;
}

export const LeaveTabsBar = memo(function LeaveTabsBar({
  activeTab,
  setActiveTab,
  pendingCount,
  onLeaveTodayCount,
  isSuperAdmin = false,
}: LeaveTabsBarProps) {
  const $ui = useAppUiText();
  const { can, role } = usePermissions();
  const canRequests = isSuperAdmin || can("leave") || Boolean(role?.leave_approve);
  const canCalendar = isSuperAdmin || can("leave-calendar");

  const tabs = [
    ...(canRequests
      ? [{ key: "requests" as const, label: "Leave Requests", icon: "ri-file-list-3-line", count: pendingCount }]
      : []),
    ...(isSuperAdmin
      ? [{ key: "balances" as const, label: "Balances & Entitlements", icon: "ri-pie-chart-line", count: null }]
      : []),
    ...(canCalendar
      ? [{ key: "calendar" as const, label: "Leave Calendar", icon: "ri-calendar-event-line", count: onLeaveTodayCount > 0 ? onLeaveTodayCount : null }]
      : []),
  ];

  const activeObj = tabs.find((t) => t.key === activeTab);

  return (
    <div className="border-b border-border">
      {/* Mobile Filter Dropdown */}
      <div className="sm:hidden w-full pb-2">
        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center pointer-events-none text-primary">
            <i className={`${activeObj?.icon || "ri-filter-3-line"} text-sm`} />
          </div>
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as "requests" | "balances" | "calendar")}
            className="w-full pl-9 pr-8 py-2.5 bg-white border border-border rounded-xl text-xs font-bold text-foreground shadow-2xs appearance-none focus:outline-none focus:border-primary cursor-pointer"
          >
            {tabs.map((t) => (
              <option key={t.key} value={t.key}>
                {$ui(t.label)} {t.count !== null && t.count > 0 ? $ui("({{value0}})", { value0: (t.count) }) : ""}
              </option>
            ))}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
            <i className="ri-arrow-down-s-line text-sm" />
          </div>
        </div>
      </div>

      {/* Desktop Tabs */}
      <div className="hidden sm:flex items-center gap-1 sm:gap-2 min-w-max overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-[13px] font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap -mb-px ${
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-input"
              }`}
            >
              <i className={`${t.icon} text-sm ${isActive ? "text-primary" : "text-muted-foreground"}`} />
              <span>{$ui(t.label)}</span>
              {t.count !== null && t.count > 0 && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                    isActive ? "bg-primary/10 text-primary" : "bg-muted text-foreground"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});
