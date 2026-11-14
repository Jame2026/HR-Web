import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { usePermissions } from "@/features/auth";

interface Props {
  activeMainTab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours";
  setActiveMainTab: (tab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours") => void;
}

export const AttendanceMainTabs = memo(function AttendanceMainTabs({
  activeMainTab,
  setActiveMainTab,
}: Props) {
  const $ui = useAppUiText();
  const { can, isSuperAdmin } = usePermissions();

  const allTabs: Array<{
    id: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours";
    label: string;
    icon: string;
    module: string;
  }> = [
    { id: "attendance", label: "Attendance Logs", icon: "ri-fingerprint-line", module: "attendance" },
    { id: "attendance-schedule", label: "Monthly Attendance & Schedule", icon: "ri-calendar-todo-line", module: "shifts" },
    { id: "schedule-templates", label: "Schedule Templates", icon: "ri-calendar-schedule-line", module: "shifts" },
    { id: "shifts", label: "Shifts", icon: "ri-time-line", module: "shifts" },
    { id: "working-hours", label: "Working Hours", icon: "ri-time-zone-line", module: "shifts" },
  ];

  const tabs = allTabs.filter((t) => isSuperAdmin || can(t.module));

  return (
    <div className="inline-flex bg-muted p-1 rounded-xl border border-border overflow-x-auto max-w-full">
      {tabs.map((tab) => {
        const isActive = activeMainTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveMainTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
              isActive
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-foreground hover:text-foreground dark:hover:text-white"
            }`}
          >
            <i className={`${tab.icon} text-xs`} />
            {$ui(tab.label)}
          </button>
        );
      })}
    </div>
  );
});
